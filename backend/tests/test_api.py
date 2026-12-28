from io import BytesIO
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient


def _make_test_png():
    buf = BytesIO()
    Image.new("RGB", (200, 200), color=(99, 102, 241)).save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile("sample.png", buf.read(), content_type="image/png")


@pytest.mark.django_db
def test_end_to_end_merchant_storefront_multi_courier_whatsapp_and_bulk_print(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path / "media"
    # Credentials below are fake: force test mode so no real courier API is called.
    settings.COURIER_SANDBOX_MODE = True
    client = APIClient()

    # 1. Merchant signup creates store + trial subscription
    signup_res = client.post(
        "/api/v1/auth/signup/",
        {
            "email": "founder@boomspace.in",
            "password": "password123",
            "full_name": "Aarav",
            "store_name": "Aura Crafts",
            "store_slug": "auracrafts",
            "support_phone": "9876543210",
        },
        format="json",
    )
    assert signup_res.status_code == 201
    token = signup_res.data["tokens"]["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    # 2. Customize storefront theme JSON
    theme = signup_res.data["store"]["theme_config"]
    theme["accent_color"] = "#E11D48"
    theme_res = client.patch("/api/v1/store/theme/", {"theme_config": theme}, format="json")
    assert theme_res.status_code == 200
    assert theme_res.data["theme_config"]["accent_color"] == "#E11D48"

    # 3. Create product + upload image (auto-optimized to WebP on local disk)
    prod_res = client.post(
        "/api/v1/products/",
        {
            "title": "Handloom Cotton Tote",
            "base_price": "799.00",
            "stock_qty": 20,
            "weight_grams": 350,
            "gst_rate": "5.00",
        },
        format="json",
    )
    assert prod_res.status_code == 201
    product_id = prod_res.data["id"]

    img_res = client.post(
        f"/api/v1/products/{product_id}/images/",
        {"image": _make_test_png(), "alt_text": "Tote bag"},
        format="multipart",
    )
    assert img_res.status_code == 201
    assert img_res.data["url"].endswith(".webp")

    # 4. Configure Shiprocket (default auto-book) and Delhivery + BYO WhatsApp
    sr_res = client.put(
        "/api/v1/shipping/couriers/",
        {
            "provider": "shiprocket",
            "credentials": {"email": "ops@auracrafts.in", "password": "secret"},
            "is_enabled": True,
            "is_default": True,
            "auto_book_on_confirm": True,
        },
        format="json",
    )
    assert sr_res.status_code == 200
    assert sr_res.data["has_credentials"] is True

    dlv_res = client.put(
        "/api/v1/shipping/couriers/",
        {
            "provider": "delhivery",
            "credentials": {"api_token": "dlv-secret"},
            "is_enabled": True,
            "is_default": False,
        },
        format="json",
    )
    assert dlv_res.status_code == 200

    wa_res = client.put(
        "/api/v1/notifications/whatsapp/config/",
        {"waba_id": "111222", "phone_number_id": "333444", "access_token": "wa-token", "is_enabled": True},
        format="json",
    )
    assert wa_res.status_code == 200
    assert wa_res.data["has_access_token"] is True

    # 5. Public storefront resolve & checkout (COD -> auto-books default Shiprocket AWB)
    pub = APIClient()
    resolve_res = pub.get("/api/v1/storefront/resolve/?slug=auracrafts")
    assert resolve_res.status_code == 200
    assert resolve_res.data["theme_config"]["accent_color"] == "#E11D48"

    checkout_res = pub.post(
        "/api/v1/storefront/checkout/?slug=auracrafts",
        {
            "customer_name": "Riya Sharma",
            "customer_phone": "9988776655",
            "shipping_address": "12 MG Road",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560001",
            "payment_method": "COD",
            "items": [{"product_id": product_id, "quantity": 2}],
        },
        format="json",
    )
    assert checkout_res.status_code == 201
    assert checkout_res.data["courier_provider"] == "shiprocket"
    assert checkout_res.data["awb_number"].startswith("SR-")
    assert checkout_res.data["status"] == "shipped"
    order_id = checkout_res.data["id"]

    # 6. Manual booking for a second order using Delhivery explicitly
    sr_off = client.put(
        "/api/v1/shipping/couriers/",
        {"provider": "shiprocket", "auto_book_on_confirm": False, "is_enabled": True, "is_default": True},
        format="json",
    )
    assert sr_off.status_code == 200

    checkout2 = pub.post(
        "/api/v1/storefront/checkout/?slug=auracrafts",
        {
            "customer_name": "Kabir Nair",
            "customer_phone": "9123456780",
            "shipping_address": "44 Indiranagar",
            "shipping_city": "Bengaluru",
            "shipping_state": "Karnataka",
            "shipping_pincode": "560038",
            "payment_method": "COD",
            "items": [{"product_id": product_id, "quantity": 1}],
        },
        format="json",
    )
    assert checkout2.status_code == 201
    assert checkout2.data["awb_number"] is None

    book_dlv = client.post(
        "/api/v1/shipping/book/",
        {"order_ids": [checkout2.data["id"]], "provider": "delhivery"},
        format="json",
    )
    assert book_dlv.status_code == 200
    assert book_dlv.data["orders"][0]["courier_provider"] == "delhivery"
    assert book_dlv.data["orders"][0]["awb_number"].startswith("DLV-")

    # 7. Zero-storage bulk print JSON endpoint
    print_res = client.get(f"/api/v1/orders/bulk-print/?ids={order_id},{checkout2.data['id']}")
    assert print_res.status_code == 200
    assert len(print_res.data["orders"]) == 2

    # 8. Cashfree sandbox subscription upgrade
    sub_res = client.post("/api/v1/billing/subscribe/", {"plan_slug": "growth"}, format="json")
    assert sub_res.status_code == 200
    assert sub_res.data["subscription"]["plan"]["slug"] == "growth"
    assert sub_res.data["subscription"]["status"] == "active"
