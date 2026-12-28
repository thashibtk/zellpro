"""Custom domains (validation, plan gate, DNS check, HTTPS allow-list) and the video library."""
import socket

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.tenants import domains

MP4_HEAD = b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 64
WEBM_HEAD = b"\x1a\x45\xdf\xa3" + b"\x00" * 64


def signup(slug):
    c = APIClient()
    r = c.post(
        "/api/v1/auth/signup/",
        {"email": f"{slug}@shop.in", "password": "password123", "full_name": "D", "store_name": slug.title(), "store_slug": slug},
        format="json",
    )
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['tokens']['access']}")
    return c


def set_plan(slug, plan_slug):
    from apps.billing.models import SaaSPlan
    from apps.tenants.models import Store

    sub = Store.objects.get(slug=slug).subscription
    sub.plan = SaaSPlan.objects.get(slug=plan_slug)
    sub.save()


@pytest.fixture
def merchant(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path / "media"
    settings.ZELLPRO_ROOT_DOMAIN = "zellpro.in"
    settings.CUSTOM_DOMAIN_CNAME_TARGET = ""
    settings.CUSTOM_DOMAIN_A_RECORD = ""
    return signup("brandshop")


@pytest.fixture
def fake_dns(monkeypatch):
    table = {}

    def lookup(name):
        if name not in table:
            raise socket.gaierror("not found")
        return table[name]

    monkeypatch.setattr(domains, "_lookup", lookup)
    return table


@pytest.mark.parametrize(
    "raw, expected",
    [
        ("https://Shop.MyBrand.com/path?x=1", "shop.mybrand.com"),
        ("www.mybrand.co.in.", "www.mybrand.co.in"),
        ("mybrand.com:443", "mybrand.com"),
    ],
)
def test_normalize_domain(raw, expected, settings):
    settings.ZELLPRO_ROOT_DOMAIN = "zellpro.in"
    assert domains.normalize_domain(raw) == expected


@pytest.mark.parametrize("raw", ["", "owner@gmail.com", "10.0.0.1", "nodot", "bad_label.com", "-x.com", "shop.zellpro.in", "zellpro.in", "a.localhost"])
def test_normalize_domain_rejects(raw, settings):
    settings.ZELLPRO_ROOT_DOMAIN = "zellpro.in"
    with pytest.raises(domains.DomainError):
        domains.normalize_domain(raw)


def test_apex_detection():
    assert domains.is_apex("mybrand.com") and domains.is_apex("mybrand.co.in")
    assert not domains.is_apex("shop.mybrand.com") and not domains.is_apex("www.mybrand.co.in")


@pytest.mark.django_db
def test_domain_needs_paid_plan(merchant, fake_dns):
    set_plan("brandshop", "starter")
    info = merchant.get("/api/v1/store/domain/").data
    assert info["address"] == "brandshop.zellpro.in" and info["plan_allows"] is False
    assert merchant.put("/api/v1/store/domain/", {"domain": "shop.mybrand.com"}, format="json").status_code == 403


@pytest.mark.django_db
def test_connect_check_and_remove_domain(merchant, fake_dns):
    set_plan("brandshop", "growth")
    res = merchant.put("/api/v1/store/domain/", {"domain": "https://Shop.MyBrand.com"}, format="json")
    assert res.status_code == 200, res.data
    assert res.data["domain"] == "shop.mybrand.com" and res.data["status"] == "pending"
    assert res.data["check"]["reason"] == "not_found"
    assert res.data["records"] == [{"type": "CNAME", "name": "shop", "value": "brandshop.zellpro.in", "for": "shop.mybrand.com"}]

    # Points somewhere else
    fake_dns["shop.mybrand.com"] = ("shop.mybrand.com", [], ["1.2.3.4"])
    fake_dns["brandshop.zellpro.in"] = ("brandshop.zellpro.in", [], ["5.6.7.8"])
    res = merchant.post("/api/v1/store/domain/check/")
    assert res.data["check"]["reason"] == "wrong_target" and res.data["status"] == "pending"

    # CNAME to the store
    fake_dns["shop.mybrand.com"] = ("brandshop.zellpro.in", ["shop.mybrand.com"], ["5.6.7.8"])
    res = merchant.post("/api/v1/store/domain/check/")
    assert res.data["status"] == "connected" and res.data["verified_at"]

    # The store resolves on its domain, and HTTPS is allowed only for it
    assert APIClient().get("/api/v1/storefront/resolve/?host=shop.mybrand.com").data["slug"] == "brandshop"
    assert APIClient().get("/api/v1/domains/tls-allowed/?domain=shop.mybrand.com").status_code == 200
    assert APIClient().get("/api/v1/domains/tls-allowed/?domain=other.com").status_code == 404

    # The general store update can no longer change the domain
    merchant.patch("/api/v1/store/", {"custom_domain": "evil.com"}, format="json")
    assert merchant.get("/api/v1/store/domain/").data["domain"] == "shop.mybrand.com"

    res = merchant.delete("/api/v1/store/domain/")
    assert res.data["domain"] == "" and res.data["status"] == ""
    assert APIClient().get("/api/v1/domains/tls-allowed/?domain=shop.mybrand.com").status_code == 404


@pytest.mark.django_db
def test_domain_validation_and_conflicts(merchant, fake_dns, settings):
    set_plan("brandshop", "growth")
    assert merchant.put("/api/v1/store/domain/", {"domain": "me@gmail.com"}, format="json").status_code == 400
    assert merchant.put("/api/v1/store/domain/", {"domain": "x.zellpro.in"}, format="json").status_code == 400
    assert merchant.put("/api/v1/store/domain/", {"domain": "mybrand.com"}, format="json").status_code == 200

    # Root domain: www CNAME, plus an A record once the server IP is configured
    info = merchant.get("/api/v1/store/domain/").data
    assert info["is_apex"] and [r["type"] for r in info["records"]] == ["CNAME"]
    settings.CUSTOM_DOMAIN_A_RECORD = "203.0.113.7"
    info = merchant.get("/api/v1/store/domain/").data
    assert [(r["type"], r["name"]) for r in info["records"]] == [("A", "@"), ("CNAME", "www")]
    fake_dns["mybrand.com"] = ("mybrand.com", [], ["203.0.113.7"])
    assert merchant.post("/api/v1/store/domain/check/").data["status"] == "connected"

    other = signup("othershop")
    set_plan("othershop", "growth")
    assert other.put("/api/v1/store/domain/", {"domain": "MyBrand.com"}, format="json").status_code == 409


@pytest.mark.django_db
def test_video_library(merchant):
    res = merchant.post("/api/v1/store/videos/", {"video": SimpleUploadedFile("My Clip.mp4", MP4_HEAD, content_type="video/mp4")}, format="multipart")
    assert res.status_code == 201, res.data
    assert res.data["url"].startswith("http://testserver/media/tenants/brandshop/videos/my_clip-") and res.data["url"].endswith(".mp4")
    assert merchant.post("/api/v1/store/videos/", {"video": SimpleUploadedFile("loop.webm", WEBM_HEAD)}, format="multipart").status_code == 201

    # Renamed or unsupported files are refused
    for name, body in [("fake.mp4", b"<html>not a video</html>"), ("clip.webm", MP4_HEAD), ("clip.avi", MP4_HEAD)]:
        assert merchant.post("/api/v1/store/videos/", {"video": SimpleUploadedFile(name, body)}, format="multipart").status_code == 400

    listed = merchant.get("/api/v1/store/videos/").data
    assert len(listed) == 2

    # Another store can't see or delete them
    other = signup("othershop")
    assert other.get("/api/v1/store/videos/").data == []
    assert other.delete(f"/api/v1/store/videos/{listed[0]['id']}/").status_code == 404
    assert merchant.delete(f"/api/v1/store/videos/{listed[0]['id']}/").status_code == 204
    assert len(merchant.get("/api/v1/store/videos/").data) == 1


@pytest.mark.django_db
def test_root_domain_uses_www_record(merchant, fake_dns):
    set_plan("brandshop", "growth")
    merchant.put("/api/v1/store/domain/", {"domain": "mybrand.com"}, format="json")
    # Only www has a record (root domains can't hold a CNAME)
    fake_dns["www.mybrand.com"] = ("brandshop.zellpro.in", ["www.mybrand.com"], ["5.6.7.8"])
    assert merchant.post("/api/v1/store/domain/check/").data["status"] == "connected"
    assert APIClient().get("/api/v1/storefront/resolve/?host=www.mybrand.com").data["slug"] == "brandshop"
    assert APIClient().get("/api/v1/domains/tls-allowed/?domain=www.mybrand.com").status_code == 200

    other = signup("othershop")
    set_plan("othershop", "growth")
    assert other.put("/api/v1/store/domain/", {"domain": "www.mybrand.com"}, format="json").status_code == 409
