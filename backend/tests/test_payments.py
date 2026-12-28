"""Seller-owned payment gateways: settings, checkout, verification, UPI & Notify, expiry, refunds, webhooks.
No real gateway is called: requests are mocked."""
import hashlib
import hmac
import json
import base64
from datetime import timedelta
from unittest import mock

import pytest
import requests
from django.utils import timezone
from rest_framework.test import APIClient

from apps.catalog.models import Product
from apps.orders.models import Order
from apps.payments.logic import expire_unpaid_orders
from apps.payments.models import Payment, PaymentMethodConfig, Refund

RZP_ID, RZP_SECRET, RZP_WEBHOOK = "rzp_test_ABC123", "rzp_secret_xyz", "whsec_1"


def resp(status_code=200, body=None):
    r = requests.Response()
    r.status_code = status_code
    r._content = json.dumps(body if body is not None else {}).encode()
    r.headers["Content-Type"] = "application/json"
    r.url = "https://gateway.test/"
    return r


@pytest.fixture
def shop(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path / "media"
    client = APIClient()
    signup = client.post(
        "/api/v1/auth/signup/",
        {"email": "pay@shop.in", "password": "password123", "full_name": "Owner",
         "store_name": "Pay Shop", "store_slug": "payshop", "support_phone": "9876543210"},
        format="json",
    )
    assert signup.status_code == 201
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {signup.data['tokens']['access']}")
    product = client.post(
        "/api/v1/products/",
        {"title": "Tee", "base_price": "500.00", "stock_qty": 10, "weight_grams": 250, "gst_rate": "0"},
        format="json",
    ).data
    client.product_id = product["id"]
    return client


def checkout(option=None, payment_method=None, qty=1, product_id=None, phone="9988776655"):
    body = {
        "customer_name": "Riya", "customer_phone": phone,
        "shipping_address": "12 MG Road", "shipping_city": "Bengaluru",
        "shipping_state": "Karnataka", "shipping_pincode": "560001",
        "items": [{"product_id": product_id, "quantity": qty}],
    }
    if option:
        body["payment_option"] = option
    if payment_method:
        body["payment_method"] = payment_method
    return APIClient().post("/api/v1/storefront/checkout/?slug=payshop", body, format="json")


def connect_razorpay(client, extra_charge="0"):
    with mock.patch("apps.payments.services.razorpay.requests.get", return_value=resp(200, {"items": []})):
        res = client.put(
            "/api/v1/payments/methods/razorpay/",
            {"key_id": RZP_ID, "key_secret": RZP_SECRET, "webhook_secret": RZP_WEBHOOK,
             "is_enabled": True, "extra_charge": extra_charge},
            format="json",
        )
    assert res.status_code == 200, res.data
    return res


def rzp_signature(order_id, payment_id):
    return hmac.new(RZP_SECRET.encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()


# ---------------- settings ----------------

@pytest.mark.django_db
def test_cannot_enable_gateway_without_keys(shop):
    res = shop.put("/api/v1/payments/methods/razorpay/", {"is_enabled": True}, format="json")
    assert res.status_code == 400
    assert "API keys" in res.data["detail"]


@pytest.mark.django_db
def test_wrong_keys_are_rejected_with_gateway_message(shop):
    with mock.patch(
        "apps.payments.services.razorpay.requests.get",
        return_value=resp(401, {"error": {"description": "Authentication failed"}}),
    ):
        res = shop.put(
            "/api/v1/payments/methods/razorpay/",
            {"key_id": RZP_ID, "key_secret": "bad", "is_enabled": True},
            format="json",
        )
    assert res.status_code == 400
    assert "rejected the API keys" in res.data["detail"]
    assert "Authentication failed" in res.data["detail"]


@pytest.mark.django_db
def test_saved_keys_are_never_returned_and_mode_is_detected(shop):
    res = connect_razorpay(shop)
    rzp = res.data["razorpay"]
    assert rzp["mode"] == "test" and rzp["is_enabled"] and rzp["has_webhook_secret"]
    assert rzp["webhook_url"].endswith("/api/v1/payments/webhooks/razorpay/payshop/")
    assert RZP_SECRET not in json.dumps(res.data)

    store = APIClient().get("/api/v1/storefront/resolve/?slug=payshop").data
    codes = [m["code"] for m in store["payment_methods"]]
    assert codes == ["cod", "razorpay"]
    assert RZP_SECRET not in json.dumps(store) and RZP_ID not in json.dumps(store["payment_methods"])


# ---------------- checkout ----------------

@pytest.mark.django_db
def test_prepaid_without_a_gateway_is_no_longer_free(shop):
    res = checkout(payment_method="PREPAID", product_id=shop.product_id)
    assert res.status_code == 400
    assert not Order.objects.exists()


@pytest.mark.django_db
def test_disabled_method_cannot_be_used(shop):
    res = checkout(option="razorpay", product_id=shop.product_id)
    assert res.status_code == 400
    assert "not available" in str(res.data)


@pytest.mark.django_db
def test_cod_limits(shop):
    shop.put("/api/v1/payments/methods/cod/", {"max_order_value": "800"}, format="json")
    res = checkout(option="cod", qty=2, product_id=shop.product_id)  # ₹1000
    assert res.status_code == 400
    assert "up to ₹800" in str(res.data)
    assert checkout(option="cod", qty=1, product_id=shop.product_id).status_code == 201


@pytest.mark.django_db
def test_razorpay_checkout_then_verify_confirms_order(shop):
    connect_razorpay(shop, extra_charge="10")
    with mock.patch(
        "apps.payments.services.razorpay.requests.post",
        return_value=resp(200, {"id": "order_RZ1", "amount": 51000}),
    ):
        res = checkout(option="razorpay", product_id=shop.product_id)
    assert res.status_code == 201
    assert res.data["status"] == "pending" and res.data["payment_status"] == "awaiting_payment"
    assert res.data["payment_fee"] == "10.00" and res.data["total_amount"] == "510.00"
    pay = res.data["payment"]
    assert pay["key_id"] == RZP_ID and pay["gateway_order_id"] == "order_RZ1" and pay["amount_paise"] == 51000
    assert RZP_SECRET not in json.dumps(res.data)
    order_number = res.data["order_number"]

    # Unpaid online orders cannot be shipped
    book = shop.post("/api/v1/shipping/book/", {"order_ids": [res.data["id"]]}, format="json")
    assert book.status_code == 502 and "Payment has not been received" in book.data["detail"]

    # Forged signature is refused
    bad = APIClient().post(
        "/api/v1/payments/storefront/verify/",
        {"store_slug": "payshop", "order_number": order_number, "razorpay_order_id": "order_RZ1",
         "razorpay_payment_id": "pay_1", "razorpay_signature": "forged"},
        format="json",
    )
    assert bad.status_code == 400
    assert Order.objects.get(order_number=order_number).payment_status == "awaiting_payment"

    with mock.patch(
        "apps.payments.services.razorpay.requests.get",
        return_value=resp(200, {"items": [{"id": "pay_1", "status": "captured", "amount": 51000}]}),
    ):
        ok = APIClient().post(
            "/api/v1/payments/storefront/verify/",
            {"store_slug": "payshop", "order_number": order_number, "razorpay_order_id": "order_RZ1",
             "razorpay_payment_id": "pay_1", "razorpay_signature": rzp_signature("order_RZ1", "pay_1")},
            format="json",
        )
    assert ok.status_code == 200
    assert ok.data["order"]["payment_status"] == "paid" and ok.data["order"]["status"] == "confirmed"
    assert Payment.objects.get(order__order_number=order_number).gateway_payment_id == "pay_1"


@pytest.mark.django_db
def test_razorpay_webhook_requires_valid_signature_and_confirms(shop):
    connect_razorpay(shop)
    with mock.patch("apps.payments.services.razorpay.requests.post", return_value=resp(200, {"id": "order_W1"})):
        order_number = checkout(option="razorpay", product_id=shop.product_id).data["order_number"]
    body = json.dumps({"event": "order.paid", "payload": {"order": {"entity": {"id": "order_W1"}}}}).encode()

    anon = APIClient()
    assert anon.post("/api/v1/payments/webhooks/razorpay/payshop/", body, content_type="application/json",
                     HTTP_X_RAZORPAY_SIGNATURE="nope").status_code == 401

    sig = hmac.new(RZP_WEBHOOK.encode(), body, hashlib.sha256).hexdigest()
    with mock.patch(
        "apps.payments.services.razorpay.requests.get",
        return_value=resp(200, {"items": [{"id": "pay_W", "status": "captured"}]}),
    ):
        ok = anon.post("/api/v1/payments/webhooks/razorpay/payshop/", body, content_type="application/json",
                       HTTP_X_RAZORPAY_SIGNATURE=sig)
    assert ok.status_code == 200
    assert Order.objects.get(order_number=order_number).status == "confirmed"


@pytest.mark.django_db
def test_cashfree_checkout_and_verify(shop):
    with mock.patch("apps.payments.services.cashfree.requests.get", return_value=resp(404, {"message": "not found"})):
        res = shop.put(
            "/api/v1/payments/methods/cashfree/",
            {"app_id": "CF_APP", "secret_key": "cf_secret", "environment": "sandbox", "is_enabled": True},
            format="json",
        )
    assert res.status_code == 200 and res.data["cashfree"]["mode"] == "test"

    with mock.patch(
        "apps.payments.services.cashfree.requests.post",
        return_value=resp(200, {"payment_session_id": "session_abc", "order_status": "ACTIVE"}),
    ) as post:
        co = checkout(option="cashfree", product_id=shop.product_id)
    assert co.status_code == 201
    assert co.data["payment"]["payment_session_id"] == "session_abc"
    sent = post.call_args.kwargs["json"]
    assert sent["customer_details"]["customer_phone"] == "9988776655"
    assert "notify_url" not in sent.get("order_meta", {})  # local http URL is not sent

    def fake_get(url, **kw):
        if url.endswith("/payments"):
            return resp(200, [{"cf_payment_id": 777, "payment_status": "SUCCESS"}])
        return resp(200, {"order_status": "PAID"})

    with mock.patch("apps.payments.services.cashfree.requests.get", side_effect=fake_get):
        v = APIClient().post("/api/v1/payments/storefront/verify/",
                             {"store_slug": "payshop", "order_number": co.data["order_number"]}, format="json")
    assert v.status_code == 200 and v.data["order"]["payment_status"] == "paid"
    assert Payment.objects.get(order__order_number=co.data["order_number"]).gateway_payment_id == "777"


@pytest.mark.django_db
def test_cashfree_webhook_signature():
    from apps.payments.services.cashfree import CashfreeGateway

    gw = CashfreeGateway({"app_id": "a", "secret_key": "s3cret"}, {"environment": "sandbox"})
    body, ts = b'{"data":{}}', "1700000000"
    sig = base64.b64encode(hmac.new(b"s3cret", ts.encode() + body, hashlib.sha256).digest()).decode()
    assert gw.verify_webhook(body, {"x-webhook-signature": sig, "x-webhook-timestamp": ts})
    assert not gw.verify_webhook(body, {"x-webhook-signature": "bad", "x-webhook-timestamp": ts})


# ---------------- UPI & Notify ----------------

@pytest.mark.django_db
def test_upi_manual_flow_approve_and_reject(shop):
    bad = shop.put("/api/v1/payments/methods/upi_manual/", {"upi_id": "not-a-upi", "is_enabled": True}, format="json")
    assert bad.status_code == 400
    ok = shop.put("/api/v1/payments/methods/upi_manual/",
                  {"upi_id": "payshop@okaxis", "payee_name": "Pay Shop", "is_enabled": True}, format="json")
    assert ok.status_code == 200

    co = checkout(option="upi_manual", qty=2, product_id=shop.product_id)
    assert co.status_code == 201
    upi = co.data["payment"]
    assert upi["upi_link"].startswith("upi://pay?pa=payshop@okaxis") and "am=1000.00" in upi["upi_link"]
    assert upi["qr_svg"].startswith("data:image/svg+xml")
    assert Product.objects.get(pk=shop.product_id).stock_qty == 8

    submit = {"store_slug": "payshop", "order_number": co.data["order_number"], "utr": "412345678901"}
    assert APIClient().post("/api/v1/payments/storefront/upi/submit/", {**submit, "phone": "9000000000"},
                            format="json").status_code == 404
    r = APIClient().post("/api/v1/payments/storefront/upi/submit/", {**submit, "phone": "+91 99887 76655"},
                         format="json")
    assert r.status_code == 200 and r.data["order"]["payment_status"] == "verification_pending"

    feed = shop.get("/api/v1/notifications/feed/").data
    assert any("Verify UPI payment" in f["title"] for f in feed)

    approved = shop.post(f"/api/v1/payments/orders/{co.data['id']}/upi-review/", {"approve": True}, format="json")
    assert approved.status_code == 200
    assert approved.data["payment_status"] == "paid" and approved.data["status"] == "confirmed"

    # Rejected payment cancels the order and returns stock
    co2 = checkout(option="upi_manual", qty=1, product_id=shop.product_id)
    assert Product.objects.get(pk=shop.product_id).stock_qty == 7
    rej = shop.post(f"/api/v1/payments/orders/{co2.data['id']}/upi-review/", {"approve": False}, format="json")
    assert rej.data["status"] == "cancelled" and rej.data["payment_status"] == "failed"
    assert Product.objects.get(pk=shop.product_id).stock_qty == 8


@pytest.mark.django_db
def test_unpaid_orders_expire_and_release_stock(shop):
    shop.put("/api/v1/payments/methods/upi_manual/", {"upi_id": "payshop@okaxis", "is_enabled": True}, format="json")
    co = checkout(option="upi_manual", qty=3, product_id=shop.product_id)
    assert Product.objects.get(pk=shop.product_id).stock_qty == 7
    Order.objects.filter(pk=co.data["id"]).update(created_at=timezone.now() - timedelta(hours=3))
    assert expire_unpaid_orders() == 1
    order = Order.objects.get(pk=co.data["id"])
    assert order.status == "cancelled" and order.payment_status == "failed"
    assert Product.objects.get(pk=shop.product_id).stock_qty == 10


# ---------------- refunds ----------------

@pytest.mark.django_db
def test_razorpay_partial_and_full_refund(shop):
    connect_razorpay(shop)
    with mock.patch("apps.payments.services.razorpay.requests.post", return_value=resp(200, {"id": "order_R"})):
        co = checkout(option="razorpay", product_id=shop.product_id)
    order = Order.objects.get(pk=co.data["id"])
    with mock.patch("apps.payments.services.razorpay.requests.get",
                    return_value=resp(200, {"items": [{"id": "pay_R", "status": "captured"}]})):
        from apps.payments.logic import sync_payment
        sync_payment(order.payments.first())

    too_much = shop.post(f"/api/v1/payments/orders/{order.id}/refund/", {"amount": "999"}, format="json")
    assert too_much.status_code == 400 and "between" in too_much.data["detail"]

    with mock.patch("apps.payments.services.razorpay.requests.post",
                    return_value=resp(200, {"id": "rfnd_1", "status": "processed"})) as post:
        part = shop.post(f"/api/v1/payments/orders/{order.id}/refund/", {"amount": "200", "reason": "size"}, format="json")
    assert part.status_code == 200
    assert post.call_args.args[0].endswith("/payments/pay_R/refund")
    assert post.call_args.kwargs["json"]["amount"] == 20000
    assert part.data["payment_status"] == "partially_refunded" and part.data["refundable_amount"] == "300.00"

    with mock.patch("apps.payments.services.razorpay.requests.post",
                    return_value=resp(400, {"error": {"description": "Refund amount exceeds"}})):
        failed = shop.post(f"/api/v1/payments/orders/{order.id}/refund/", {"amount": "300"}, format="json")
    assert failed.status_code == 400 and "Refund amount exceeds" in failed.data["detail"]
    order.refresh_from_db()
    assert order.amount_refunded == 200 and order.payment_status == "partially_refunded"
    assert Refund.objects.filter(order=order, status="failed").count() == 1


@pytest.mark.django_db
def test_cod_refund_is_manual_and_needs_payment(shop):
    co = checkout(option="cod", product_id=shop.product_id)
    not_paid = shop.post(f"/api/v1/payments/orders/{co.data['id']}/refund/", {"amount": "100"}, format="json")
    assert not_paid.status_code == 400 and "Only paid orders" in not_paid.data["detail"]

    shop.patch(f"/api/v1/orders/{co.data['id']}/", {"status": "delivered", "payment_status": "paid"}, format="json")
    full = shop.post(f"/api/v1/payments/orders/{co.data['id']}/refund/", {"amount": "500"}, format="json")
    assert full.status_code == 200
    assert full.data["payment_status"] == "refunded"
    assert full.data["refunds"][0]["provider"] == "manual" and full.data["refunds"][0]["status"] == "processed"


@pytest.mark.django_db
def test_packer_cannot_change_payments(shop):
    from django.contrib.auth import get_user_model
    from apps.tenants.models import Store, StoreMember

    user = get_user_model().objects.create_user(username="packer@shop.in", email="packer@shop.in", password="password123")
    StoreMember.objects.create(store=Store.objects.get(slug="payshop"), user=user, role=StoreMember.ROLE_PACKER)
    c = APIClient()
    token = c.post("/api/v1/auth/login/", {"email": "packer@shop.in", "password": "password123"}, format="json")
    assert token.status_code == 200, token.data
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {token.data['tokens']['access']}")
    assert c.put("/api/v1/payments/methods/cod/", {"is_enabled": False}, format="json").status_code == 403
