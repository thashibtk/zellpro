"""Courier live/test mode and error reporting (no real courier APIs are called)."""
from unittest import mock

import pytest
import requests
from rest_framework.test import APIClient

from apps.orders.models import Order
from apps.shipping.models import Shipment


def _fake_response(status_code=200, json_body=None):
    resp = requests.Response()
    resp.status_code = status_code
    resp._content = (b"{}" if json_body is None else __import__("json").dumps(json_body).encode())
    resp.headers["Content-Type"] = "application/json"
    resp.url = "https://courier.test/api"
    return resp


@pytest.fixture
def merchant(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path / "media"
    settings.COURIER_SANDBOX_MODE = False
    client = APIClient()
    signup = client.post(
        "/api/v1/auth/signup/",
        {
            "email": "owner@shiptest.in",
            "password": "password123",
            "full_name": "Owner",
            "store_name": "Ship Test",
            "store_slug": "shiptest",
            "support_phone": "9876543210",
        },
        format="json",
    )
    assert signup.status_code == 201
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {signup.data['tokens']['access']}")
    product = client.post(
        "/api/v1/products/",
        {"title": "Mug", "base_price": "449.00", "stock_qty": 10, "weight_grams": 380, "gst_rate": "12.00"},
        format="json",
    )
    assert product.status_code == 201

    def place_order():
        res = APIClient().post(
            "/api/v1/storefront/checkout/?slug=shiptest",
            {
                "customer_name": "Riya",
                "customer_phone": "9988776655",
                "shipping_address": "12 MG Road",
                "shipping_city": "Bengaluru",
                "shipping_state": "Karnataka",
                "shipping_pincode": "560001",
                "payment_method": "COD",
                "items": [{"product_id": product.data["id"], "quantity": 1}],
            },
            format="json",
        )
        assert res.status_code == 201
        return res.data["id"]

    client.place_order = place_order
    return client


def _save_shiprocket(client, with_credentials=True):
    body = {"provider": "shiprocket", "is_enabled": True, "is_default": True}
    if with_credentials:
        body["credentials"] = {"email": "ops@shiptest.in", "password": "secret"}
    res = client.put("/api/v1/shipping/couriers/", body, format="json")
    assert res.status_code == 200
    return res


@pytest.mark.django_db
def test_mode_is_test_without_credentials_and_live_with_them(merchant):
    listing = merchant.get("/api/v1/shipping/couriers/")
    assert all(c["mode"] == "test" for c in listing.data)

    saved = _save_shiprocket(merchant)
    assert saved.data["mode"] == "live"


@pytest.mark.django_db
def test_global_switch_forces_test_mode(merchant, settings):
    settings.COURIER_SANDBOX_MODE = True
    saved = _save_shiprocket(merchant)
    assert saved.data["mode"] == "test"

    order_id = merchant.place_order()
    with mock.patch("apps.shipping.services.shiprocket.requests.post") as post:
        res = merchant.post("/api/v1/shipping/book/", {"order_ids": [order_id]}, format="json")
    post.assert_not_called()
    assert res.status_code == 200
    assert res.data["booked_count"] == 1
    assert res.data["test_mode"] is True


@pytest.mark.django_db
def test_live_booking_calls_shiprocket_and_saves_real_awb(merchant):
    _save_shiprocket(merchant)
    order_id = merchant.place_order()

    responses = [
        _fake_response(200, {"token": "jwt"}),
        _fake_response(200, {"order_id": 1, "shipment_id": 555}),
        _fake_response(200, {"response": {"data": {"awb_code": "1234567890", "courier_name": "Xpressbees"}}}),
    ]
    with mock.patch("apps.shipping.services.shiprocket.requests.post", side_effect=responses):
        res = merchant.post("/api/v1/shipping/book/", {"order_ids": [order_id]}, format="json")

    assert res.status_code == 200
    assert res.data["booked_count"] == 1
    assert res.data["test_mode"] is False
    shipment = Shipment.objects.get(order_id=order_id)
    assert shipment.awb_number == "1234567890"
    assert shipment.courier_name == "Xpressbees"
    assert Order.objects.get(pk=order_id).status == Order.STATUS_SHIPPED


@pytest.mark.django_db
def test_rejected_credentials_are_reported_not_hidden(merchant):
    _save_shiprocket(merchant)
    order_id = merchant.place_order()

    with mock.patch(
        "apps.shipping.services.shiprocket.requests.post",
        return_value=_fake_response(401, {"message": "Invalid email and password combination"}),
    ):
        res = merchant.post("/api/v1/shipping/book/", {"order_ids": [order_id]}, format="json")

    assert res.status_code == 502
    assert res.data["booked_count"] == 0
    assert res.data["failed_count"] == 1
    assert "rejected the credentials" in res.data["detail"]
    assert "Invalid email and password combination" in res.data["detail"]
    assert not Shipment.objects.filter(order_id=order_id).exists()
    assert Order.objects.get(pk=order_id).status != Order.STATUS_SHIPPED


@pytest.mark.django_db
def test_no_fake_awb_when_shiprocket_cannot_assign_courier(merchant):
    _save_shiprocket(merchant)
    order_id = merchant.place_order()

    responses = [
        _fake_response(200, {"token": "jwt"}),
        _fake_response(200, {"order_id": 1, "shipment_id": 555}),
        _fake_response(200, {"awb_assign_status": 0, "message": "No courier serviceable for pincode"}),
    ]
    with mock.patch("apps.shipping.services.shiprocket.requests.post", side_effect=responses):
        res = merchant.post("/api/v1/shipping/book/", {"order_ids": [order_id]}, format="json")

    assert res.status_code == 502
    assert "No courier serviceable" in res.data["detail"]
    assert not Shipment.objects.filter(order_id=order_id).exists()


@pytest.mark.django_db
def test_mixed_results_report_each_order(merchant):
    _save_shiprocket(merchant)
    ok_id = merchant.place_order()
    bad_id = merchant.place_order()

    responses = [
        _fake_response(200, {"token": "jwt"}),
        _fake_response(200, {"order_id": 1, "shipment_id": 1, "awb_code": "AWB-OK"}),
        _fake_response(200, {"token": "jwt"}),
        requests.Timeout("timed out"),
    ]
    with mock.patch("apps.shipping.services.shiprocket.requests.post", side_effect=responses):
        res = merchant.post("/api/v1/shipping/book/", {"order_ids": [ok_id, bad_id]}, format="json")

    assert res.status_code == 200
    assert res.data["booked_count"] == 1
    assert res.data["failed_count"] == 1
    failed = [r for r in res.data["results"] if r["status"] == "failed"][0]
    assert failed["order_id"] == bad_id
    assert "did not respond in time" in failed["error"]


@pytest.mark.django_db
def test_dtdc_live_requires_pickup_address(merchant):
    merchant.put(
        "/api/v1/shipping/couriers/",
        {"provider": "dtdc", "credentials": {"customer_code": "C1", "api_key": "K1"}, "is_enabled": True},
        format="json",
    )
    order_id = merchant.place_order()
    with mock.patch("apps.shipping.services.dtdc.requests.post") as post:
        res = merchant.post("/api/v1/shipping/book/", {"order_ids": [order_id], "provider": "dtdc"}, format="json")
    post.assert_not_called()
    assert res.status_code == 502
    assert "pickup address" in res.data["detail"]
