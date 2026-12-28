"""Site builder: favicon upload/removal, logo removal, theme validation."""
from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient


def image_upload(name="icon.png", size=(300, 200), fmt="PNG"):
    buf = BytesIO()
    Image.new("RGB", size, (200, 30, 90)).save(buf, format=fmt)
    return SimpleUploadedFile(name, buf.getvalue(), content_type=f"image/{fmt.lower()}")


@pytest.fixture
def merchant(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path / "media"
    c = APIClient()
    r = c.post(
        "/api/v1/auth/signup/",
        {"email": "d@shop.in", "password": "password123", "full_name": "D", "store_name": "Design Shop", "store_slug": "designshop"},
        format="json",
    )
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['tokens']['access']}")
    return c


@pytest.mark.django_db
def test_favicon_is_resized_to_64px_png_and_public(merchant, settings):
    res = merchant.patch("/api/v1/store/", {"favicon": image_upload()}, format="multipart")
    assert res.status_code == 200, res.data
    assert res.data["favicon_url"].endswith("-favicon.png")
    from apps.tenants.models import Store

    with Image.open(Store.objects.get(slug="designshop").favicon.path) as img:
        assert img.size == (64, 64) and img.format == "PNG"
    public = APIClient().get("/api/v1/storefront/resolve/?slug=designshop").data
    assert public["favicon_url"] == res.data["favicon_url"]


@pytest.mark.django_db
def test_remove_logo_and_favicon(merchant):
    merchant.patch("/api/v1/store/", {"logo": image_upload("logo.png"), "favicon": image_upload()}, format="multipart")
    res = merchant.patch("/api/v1/store/", {"remove_logo": "true"}, format="multipart")
    assert res.data["logo_url"] is None and res.data["favicon_url"]
    res = merchant.patch("/api/v1/store/", {"remove_favicon": True}, format="json")
    assert res.data["favicon_url"] is None


@pytest.mark.django_db
def test_theme_validation(merchant):
    assert merchant.patch("/api/v1/store/theme/", {"theme_config": {"sections": "nope"}}, format="json").status_code == 400
    huge = {"sections": [], "blob": "x" * 350_000}
    assert merchant.patch("/api/v1/store/theme/", {"theme_config": huge}, format="json").status_code == 400
    ok = merchant.patch(
        "/api/v1/store/theme/",
        {"theme_config": {"sections": [], "announcement_bar": {"enabled": True, "text": "", "messages": [{"id": "a", "text": "Hi"}]}}},
        format="json",
    )
    assert ok.status_code == 200


@pytest.mark.django_db
def test_public_catalog_hides_private_fields_and_lists_categories(merchant):
    cat = merchant.post("/api/v1/categories/", {"name": "Mugs"}, format="json").data
    merchant.post(
        "/api/v1/products/",
        {"title": "Mug", "base_price": "449.00", "stock_qty": 5, "gst_rate": "12.00", "category": cat["id"], "hsn_code": "6912", "weight_grams": 380},
        format="json",
    )
    merchant.post("/api/v1/categories/", {"name": "Empty"}, format="json")
    merchant.post("/api/v1/products/", {"title": "Hidden", "base_price": "10.00", "is_active": False}, format="json")

    anon = APIClient()
    products = anon.get("/api/v1/storefront/products/?slug=designshop").data
    assert [p["title"] for p in products] == ["Mug"]
    for private in ("orders_count", "views_count", "hsn_code", "weight_grams", "sku", "is_active"):
        assert private not in products[0]
    assert products[0]["gst_rate"] == "12.00" and products[0]["slug"]

    cats = anon.get("/api/v1/storefront/categories/?slug=designshop").data
    assert [(c["name"], c["products_count"]) for c in cats] == [("Mugs", 1)]
    assert "image" not in cats[0]
    assert anon.get("/api/v1/storefront/categories/?slug=nope").status_code == 404


@pytest.mark.django_db
def test_media_library_upload_validate_delete(merchant):
    res = merchant.post("/api/v1/store/media/", {"image": image_upload("banner.jpg", (3000, 1200), "JPEG")}, format="multipart")
    assert res.status_code == 201, res.data
    assert res.data["url"].endswith(".webp")
    assert res.data["width"] == 2400 and res.data["height"] == 960  # resized for the web

    fake = SimpleUploadedFile("evil.png", b"<script>alert(1)</script>", content_type="image/png")
    bad = merchant.post("/api/v1/store/media/", {"image": fake}, format="multipart")
    assert bad.status_code == 400

    listing = merchant.get("/api/v1/store/media/").data
    assert [m["id"] for m in listing] == [res.data["id"]]
    assert merchant.delete(f"/api/v1/store/media/{res.data['id']}/").status_code == 204
    assert merchant.get("/api/v1/store/media/").data == []


@pytest.mark.django_db
def test_theme_draft_publish_and_discard(merchant):
    live = merchant.get("/api/v1/store/theme/").data["theme_config"]
    assert merchant.get("/api/v1/store/theme/").data["theme_draft"] is None

    draft = dict(live, brand_color="#000000", sections=[{"id": "s1", "type": "rich_text", "enabled": True, "props": {"heading": "Hi"}}], seo={"title": "ignored"})
    res = merchant.patch("/api/v1/store/theme/?draft=1", {"theme_config": draft}, format="json")
    assert res.status_code == 200
    assert res.data["theme_draft"]["brand_color"] == "#000000"
    assert "seo" not in res.data["theme_draft"]  # drafts only hold editor-owned keys
    # Shoppers still see the live design
    public = APIClient().get("/api/v1/storefront/resolve/?slug=designshop").data
    assert public["theme_config"]["brand_color"] == live["brand_color"]
    assert "theme_draft" not in public

    # A change made on another Design page while a draft is open is copied into the draft
    merchant.patch("/api/v1/store/theme/", {"theme_config": dict(live, accent_color="#ABCDEF")}, format="json")
    assert merchant.get("/api/v1/store/theme/").data["theme_draft"]["accent_color"] == "#ABCDEF"

    pub = merchant.post("/api/v1/store/theme/publish/")
    assert pub.status_code == 200 and pub.data["theme_draft"] is None
    assert pub.data["theme_config"]["brand_color"] == "#000000"
    assert pub.data["theme_config"]["accent_color"] == "#ABCDEF"
    assert pub.data["theme_config"]["sections"][0]["type"] == "rich_text"
    assert merchant.post("/api/v1/store/theme/publish/").status_code == 400

    merchant.patch("/api/v1/store/theme/?draft=1", {"theme_config": dict(pub.data["theme_config"], brand_color="#111111")}, format="json")
    assert merchant.delete("/api/v1/store/theme/publish/").data["theme_draft"] is None
    assert merchant.get("/api/v1/store/theme/").data["theme_config"]["brand_color"] == "#000000"


@pytest.mark.django_db
def test_theme_versions_saved_on_publish_and_restorable(merchant):
    live = merchant.get("/api/v1/store/theme/").data["theme_config"]
    original_brand = live.get("brand_color")
    for colour in ("#111111", "#222222"):
        merchant.patch("/api/v1/store/theme/?draft=1", {"theme_config": dict(live, brand_color=colour)}, format="json")
        assert merchant.post("/api/v1/store/theme/publish/", {"label": f"Brand {colour}"}, format="json").status_code == 200

    versions = merchant.get("/api/v1/store/theme/versions/").data
    # Newest first, plus the design from before the first publish
    assert [v["label"] for v in versions] == ["Brand #222222", "Brand #111111", "Design before your first publish"]

    res = merchant.post(f"/api/v1/store/theme/versions/{versions[-1]['id']}/restore/")
    assert res.status_code == 200
    # Restoring fills the draft only; the live store is unchanged until publish
    assert res.data["theme_draft"].get("brand_color") == original_brand
    assert res.data["theme_config"]["brand_color"] == "#222222"
    assert merchant.post("/api/v1/store/theme/versions/999999/restore/").status_code == 404

    # Another store can't see or restore these versions
    other = APIClient()
    r = other.post(
        "/api/v1/auth/signup/",
        {"email": "o@shop.in", "password": "password123", "full_name": "O", "store_name": "Other", "store_slug": "othershop"},
        format="json",
    )
    other.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['tokens']['access']}")
    assert other.get("/api/v1/store/theme/versions/").data == []
    assert other.post(f"/api/v1/store/theme/versions/{versions[0]['id']}/restore/").status_code == 404


@pytest.mark.django_db
def test_media_crop_only_own_files(merchant):
    up = merchant.post("/api/v1/store/media/", {"image": image_upload("wide.png", size=(1000, 500))}, format="multipart")
    assert up.status_code == 201
    res = merchant.post(
        "/api/v1/store/media/crop/",
        {"source_url": up.data["url"], "x": 0.25, "y": 0, "width": 0.5, "height": 1},
        format="json",
    )
    assert res.status_code == 201, res.data
    assert (res.data["width"], res.data["height"]) == (500, 500)
    assert res.data["url"].endswith(".webp")

    bad = {"x": 0, "y": 0, "width": 1, "height": 1}
    for url in (
        "http://localhost/media/tenants/othershop/media/x.webp",
        "http://localhost/media/tenants/designshop/../../../settings.py",
        "/etc/passwd",
    ):
        assert merchant.post("/api/v1/store/media/crop/", dict(bad, source_url=url), format="json").status_code == 400
    # Too small an area is refused
    tiny = {"source_url": up.data["url"], "x": 0, "y": 0, "width": 0.01, "height": 0.01}
    assert merchant.post("/api/v1/store/media/crop/", tiny, format="json").status_code == 400
