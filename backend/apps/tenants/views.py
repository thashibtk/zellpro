from django.contrib.auth import authenticate
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from apps.tenants.middleware import resolve_store_from_host_or_slug
from apps.tenants.permissions import HasStoreMembership, get_user_primary_store
from apps.tenants.serializers import MerchantSignupSerializer, StoreSerializer


class MerchantSignupView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = MerchantSignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = serializer.save()
        return Response(
            {
                "user": result["user"],
                "store": StoreSerializer(result["store"], context={"request": request}).data,
                "tokens": result["tokens"],
            },
            status=status.HTTP_201_CREATED,
        )


class MerchantLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = (request.data.get("email") or "").lower().strip()
        password = request.data.get("password") or ""
        user = authenticate(request, username=email, password=password)
        if not user:
            return Response({"detail": "Invalid email or password."}, status=status.HTTP_401_UNAUTHORIZED)

        store = get_user_primary_store(user)
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": {"id": user.id, "email": user.email, "name": user.first_name},
                "store": StoreSerializer(store, context={"request": request}).data if store else None,
                "tokens": {"access": str(refresh.access_token), "refresh": str(refresh)},
            }
        )


class MerchantStoreDetailView(APIView):
    permission_classes = [HasStoreMembership]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        return Response(StoreSerializer(request.merchant_store, context={"request": request}).data)

    def patch(self, request):
        store = request.merchant_store
        data = request.data.copy()

        # Check plan gate if merchant tries to set a custom domain
        if "custom_domain" in data and data.get("custom_domain"):
            sub = getattr(store, "subscription", None)
            if not sub or not sub.plan.custom_domain_enabled:
                return Response(
                    {"detail": "Custom domains require Growth or Scale plan."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        # Explicit removal of uploaded images (JSON: {"remove_logo": true})
        for flag, field in (("remove_logo", "logo"), ("remove_favicon", "favicon")):
            raw = data.pop(flag, "")
            if isinstance(raw, list):  # multipart QueryDict.pop returns a list
                raw = raw[0] if raw else ""
            if str(raw).lower() in ("1", "true"):
                getattr(store, field).delete(save=False)
                setattr(store, field, None)
                store.save(update_fields=[field, "updated_at"])

        serializer = StoreSerializer(store, data=data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


# Theme keys owned by the visual editor. A draft only ever contains these.
EDITOR_KEYS = (
    "sections",
    "brand_color",
    "accent_color",
    "background_color",
    "font_family",
    "heading_font",
    "corner_style",
    "theme_preset",
    "template_name",
    "header",
    "footer",
    "product_card",
    "palette",
    "page_width",
    "logo_size",
)
MAX_THEME_BYTES = 300_000


def _validate_theme(theme):
    import json

    if not isinstance(theme, dict):
        return "theme_config must be a JSON object."
    if len(json.dumps(theme)) > MAX_THEME_BYTES:
        return "Site design is too large to save."
    if not isinstance(theme.get("sections", []), list):
        return "theme_config.sections must be a list."
    if len(theme.get("sections", []) or []) > 40:
        return "A page can have at most 40 sections."
    return None


class MerchantThemeUpdateView(APIView):
    """Storefront design. PATCH saves the live design, or the editor draft with ?draft=1."""

    permission_classes = [HasStoreMembership]

    def get(self, request):
        store = request.merchant_store
        return Response({"theme_config": store.theme_config, "theme_draft": store.theme_draft})

    def patch(self, request):
        store = request.merchant_store
        theme_config = request.data.get("theme_config")
        error = _validate_theme(theme_config)
        if error:
            return Response({"detail": error}, status=status.HTTP_400_BAD_REQUEST)

        if request.query_params.get("draft") in ("1", "true"):
            store.theme_draft = {k: theme_config[k] for k in EDITOR_KEYS if k in theme_config}
            store.save(update_fields=["theme_draft", "updated_at"])
            return Response({"theme_config": store.theme_config, "theme_draft": store.theme_draft})

        old = store.theme_config or {}
        # Keep an open editor draft in step with settings changed elsewhere (e.g. the Branding page),
        # so publishing the draft later doesn't undo them.
        if isinstance(store.theme_draft, dict):
            draft = dict(store.theme_draft)
            for k in EDITOR_KEYS:
                if k in theme_config and theme_config.get(k) != old.get(k):
                    draft[k] = theme_config[k]
            store.theme_draft = draft
        store.theme_config = theme_config
        store.save(update_fields=["theme_config", "theme_draft", "updated_at"])
        return Response({"theme_config": store.theme_config, "theme_draft": store.theme_draft})


class MerchantThemePublishView(APIView):
    """POST publishes the editor draft onto the live design; DELETE throws the draft away."""

    permission_classes = [HasStoreMembership]

    def post(self, request):
        store = request.merchant_store
        if not isinstance(store.theme_draft, dict):
            return Response({"detail": "There are no unpublished changes."}, status=status.HTTP_400_BAD_REQUEST)
        merged = dict(store.theme_config or {})
        merged.update({k: v for k, v in store.theme_draft.items() if k in EDITOR_KEYS})
        error = _validate_theme(merged)
        if error:
            return Response({"detail": error}, status=status.HTTP_400_BAD_REQUEST)
        if not store.theme_versions.exists():
            # Keep the design from before the first publish so it can always be brought back.
            _save_version(store, store.theme_config or {}, "Design before your first publish")
        store.theme_config = merged
        store.theme_draft = None
        store.save(update_fields=["theme_config", "theme_draft", "updated_at"])
        label = str(request.data.get("label") or "").strip()[:120] if isinstance(request.data, dict) else ""
        _save_version(store, merged, label or "Published")
        return Response({"theme_config": store.theme_config, "theme_draft": None})

    def delete(self, request):
        store = request.merchant_store
        store.theme_draft = None
        store.save(update_fields=["theme_draft", "updated_at"])
        return Response({"theme_config": store.theme_config, "theme_draft": None})


def _save_version(store, theme, label):
    from apps.tenants.models import ThemeVersion

    ThemeVersion.objects.create(store=store, snapshot={k: theme[k] for k in EDITOR_KEYS if k in theme}, label=label)
    stale = store.theme_versions.values_list("id", flat=True)[ThemeVersion.MAX_PER_STORE :]
    ThemeVersion.objects.filter(id__in=list(stale)).delete()


def _version_json(v):
    sections = v.snapshot.get("sections") if isinstance(v.snapshot, dict) else None
    return {
        "id": v.id,
        "label": v.label,
        "created_at": v.created_at.isoformat(),
        "template_name": (v.snapshot or {}).get("template_name") or "",
        "sections_count": len(sections) if isinstance(sections, list) else 0,
        "brand_color": (v.snapshot or {}).get("brand_color") or "",
    }


class MerchantThemeVersionListView(APIView):
    """Published designs, newest first."""

    permission_classes = [HasStoreMembership]

    def get(self, request):
        versions = request.merchant_store.theme_versions.all()[:50]
        return Response([_version_json(v) for v in versions])


class MerchantThemeVersionRestoreView(APIView):
    """Loads an old published design into the draft, so the seller can check it before publishing."""

    permission_classes = [HasStoreMembership]

    def post(self, request, pk):
        store = request.merchant_store
        version = store.theme_versions.filter(pk=pk).first()
        if version is None:
            return Response({"detail": "That version no longer exists."}, status=status.HTTP_404_NOT_FOUND)
        draft = {k: v for k, v in (version.snapshot or {}).items() if k in EDITOR_KEYS}
        error = _validate_theme({**(store.theme_config or {}), **draft})
        if error:
            return Response({"detail": error}, status=status.HTTP_400_BAD_REQUEST)
        store.theme_draft = draft
        store.save(update_fields=["theme_draft", "updated_at"])
        return Response({"theme_config": store.theme_config, "theme_draft": store.theme_draft})


def _media_json(request, m):
    return {
        "id": m.id,
        "url": request.build_absolute_uri(m.image.url),
        "width": m.width,
        "height": m.height,
        "alt_text": m.alt_text,
        "created_at": m.created_at.isoformat(),
    }


class MerchantMediaView(APIView):
    """Image library for storefront sections."""

    permission_classes = [HasStoreMembership]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    MAX_BYTES = 8 * 1024 * 1024

    def get(self, request):
        from apps.tenants.models import StoreMedia

        items = StoreMedia.objects.filter(store=request.merchant_store)[:200]
        return Response([_media_json(request, m) for m in items])

    def post(self, request):
        from PIL import Image, UnidentifiedImageError
        from apps.tenants.models import StoreMedia

        store = request.merchant_store
        upload = request.FILES.get("image")
        if not upload:
            return Response({"detail": "Choose an image to upload."}, status=status.HTTP_400_BAD_REQUEST)
        if upload.size > self.MAX_BYTES:
            return Response({"detail": "Images must be smaller than 8 MB."}, status=status.HTTP_400_BAD_REQUEST)
        if StoreMedia.objects.filter(store=store).count() >= StoreMedia.MAX_PER_STORE:
            return Response({"detail": "Your image library is full. Delete unused images first."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            with Image.open(upload) as img:
                img.verify()
            upload.seek(0)
        except (UnidentifiedImageError, OSError):
            return Response({"detail": "That file isn't a supported image (use JPG, PNG or WebP)."}, status=status.HTTP_400_BAD_REQUEST)
        media = StoreMedia(store=store, image=upload, alt_text=str(request.data.get("alt_text") or "")[:160])
        media.save()
        with Image.open(media.image.path) as img:
            media.width, media.height = img.size
        media.save(update_fields=["width", "height"])
        return Response(_media_json(request, media), status=status.HTTP_201_CREATED)


class MerchantMediaCropView(APIView):
    """Crops one of this store's images (library or product photo) into a new library image."""

    permission_classes = [HasStoreMembership]
    MIN_SIDE = 40

    def post(self, request):
        from io import BytesIO
        from pathlib import Path
        from urllib.parse import unquote, urlparse

        from django.conf import settings
        from django.core.files.base import ContentFile
        from PIL import Image, ImageOps, UnidentifiedImageError
        from apps.tenants.models import StoreMedia

        store = request.merchant_store
        data = request.data if isinstance(request.data, dict) else {}
        try:
            box = [float(data.get(k)) for k in ("x", "y", "width", "height")]
        except (TypeError, ValueError):
            return Response({"detail": "Choose the area to keep."}, status=status.HTTP_400_BAD_REQUEST)
        x, y, w, h = box
        if not (0 <= x < 1 and 0 <= y < 1 and 0 < w <= 1 and 0 < h <= 1):
            return Response({"detail": "Choose the area to keep."}, status=status.HTTP_400_BAD_REQUEST)

        # Only files inside this store's own media folder can be cropped.
        path = unquote(urlparse(str(data.get("source_url") or "")).path)
        prefix = f"{settings.MEDIA_URL}tenants/{store.slug}/"
        root = (Path(settings.MEDIA_ROOT) / "tenants" / store.slug).resolve()
        if not path.startswith(prefix):
            return Response({"detail": "That image can't be cropped."}, status=status.HTTP_400_BAD_REQUEST)
        source = (Path(settings.MEDIA_ROOT) / path[len(settings.MEDIA_URL):]).resolve()
        if root not in source.parents or not source.is_file():
            return Response({"detail": "That image can't be cropped."}, status=status.HTTP_400_BAD_REQUEST)
        if StoreMedia.objects.filter(store=store).count() >= StoreMedia.MAX_PER_STORE:
            return Response({"detail": "Your image library is full. Delete unused images first."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with Image.open(source) as img:
                img = ImageOps.exif_transpose(img)
                if img.mode not in ("RGB", "RGBA"):
                    img = img.convert("RGB")
                left, top = round(x * img.width), round(y * img.height)
                right, bottom = min(img.width, round((x + w) * img.width)), min(img.height, round((y + h) * img.height))
                if right - left < self.MIN_SIDE or bottom - top < self.MIN_SIDE:
                    return Response({"detail": "The selected area is too small."}, status=status.HTTP_400_BAD_REQUEST)
                cropped = img.crop((left, top, right, bottom))
                if cropped.width > 2400:
                    ratio = 2400 / cropped.width
                    cropped = cropped.resize((2400, max(1, round(cropped.height * ratio))), Image.Resampling.LANCZOS)
                buffer = BytesIO()
                cropped.save(buffer, format="WEBP", quality=85, method=6)
                size = cropped.size
        except (UnidentifiedImageError, OSError):
            return Response({"detail": "That image can't be cropped."}, status=status.HTTP_400_BAD_REQUEST)

        media = StoreMedia(store=store, width=size[0], height=size[1])
        media.image.save(f"{source.stem[:60]}-crop.webp", ContentFile(buffer.getvalue()), save=False)
        media.save()
        return Response(_media_json(request, media), status=status.HTTP_201_CREATED)


class MerchantMediaDetailView(APIView):
    permission_classes = [HasStoreMembership]

    def delete(self, request, pk):
        from apps.tenants.models import StoreMedia

        media = StoreMedia.objects.filter(store=request.merchant_store, pk=pk).first()
        if not media:
            return Response({"detail": "Image not found."}, status=status.HTTP_404_NOT_FOUND)
        media.image.delete(save=False)
        media.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PublicStorefrontResolveView(APIView):
    """Public endpoint used by Next.js middleware & storefront SSR to load tenant config."""

    permission_classes = [AllowAny]

    def get(self, request):
        slug = request.GET.get("slug", "")
        host = request.GET.get("host", "") or request.headers.get("X-Store-Host", "")
        store = resolve_store_from_host_or_slug(host=host, slug=slug) or getattr(request, "tenant", None)
        if not store:
            return Response({"detail": "Store not found."}, status=status.HTTP_404_NOT_FOUND)
        from apps.payments.logic import public_payment_methods

        data = StoreSerializer(store, context={"request": request}).data
        data["payment_methods"] = public_payment_methods(store)
        return Response(data)


# ---------------------------------------------------------------------------
# Videos
# ---------------------------------------------------------------------------

VIDEO_EXTENSIONS = (".mp4", ".webm", ".mov")


def _video_kind(head: bytes) -> str:
    """Identifies the container from the file's first bytes, so a renamed file can't pass as a video."""
    if len(head) >= 12 and head[4:8] == b"ftyp":
        return "mp4"
    if head[:4] == b"\x1a\x45\xdf\xa3":
        return "webm"
    return ""


def _video_json(request, v):
    return {
        "id": v.id,
        "url": request.build_absolute_uri(v.file.url),
        "name": v.name,
        "size_bytes": v.size_bytes,
        "created_at": v.created_at.isoformat(),
    }


class MerchantVideoView(APIView):
    """Video library for banners and video sections."""

    permission_classes = [HasStoreMembership]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        from apps.tenants.models import StoreVideo

        items = StoreVideo.objects.filter(store=request.merchant_store)[:100]
        return Response([_video_json(request, v) for v in items])

    def post(self, request):
        import os
        import uuid

        from django.utils.text import get_valid_filename
        from apps.tenants.models import StoreVideo

        store = request.merchant_store
        upload = request.FILES.get("video")
        if not upload:
            return Response({"detail": "Choose a video to upload."}, status=status.HTTP_400_BAD_REQUEST)
        stem, ext = os.path.splitext(upload.name or "")
        ext = ext.lower()
        if ext not in VIDEO_EXTENSIONS:
            return Response({"detail": "Use an MP4, WebM or MOV video."}, status=status.HTTP_400_BAD_REQUEST)
        if upload.size > StoreVideo.MAX_BYTES:
            return Response({"detail": "Videos must be smaller than 50 MB. Shorter clips load faster too."}, status=status.HTTP_400_BAD_REQUEST)
        if StoreVideo.objects.filter(store=store).count() >= StoreVideo.MAX_PER_STORE:
            return Response({"detail": "Your video library is full. Delete unused videos first."}, status=status.HTTP_400_BAD_REQUEST)
        head = upload.read(16)
        upload.seek(0)
        kind = _video_kind(head)
        if not kind or (kind == "webm") != (ext == ".webm"):
            return Response({"detail": "That file isn't a supported video (use MP4, WebM or MOV)."}, status=status.HTTP_400_BAD_REQUEST)
        safe = (get_valid_filename(stem)[:60] or "video").lower()
        upload.name = f"{safe}-{uuid.uuid4().hex[:8]}{ext}"
        video = StoreVideo.objects.create(store=store, file=upload, name=(stem or "Video")[:160], size_bytes=upload.size)
        return Response(_video_json(request, video), status=status.HTTP_201_CREATED)


class MerchantVideoDetailView(APIView):
    permission_classes = [HasStoreMembership]

    def delete(self, request, pk):
        from apps.tenants.models import StoreVideo

        video = StoreVideo.objects.filter(store=request.merchant_store, pk=pk).first()
        if not video:
            return Response({"detail": "Video not found."}, status=status.HTTP_404_NOT_FOUND)
        video.file.delete(save=False)
        video.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Custom domains
# ---------------------------------------------------------------------------


def _domain_plan(store):
    sub = getattr(store, "subscription", None)
    plan = getattr(sub, "plan", None)
    return bool(plan and plan.custom_domain_enabled), (plan.name if plan else "")


def _domain_json(store, check=None):
    from apps.tenants import domains

    allowed, plan_name = _domain_plan(store)
    saved = store.custom_domain or ""
    domain, error = "", ""
    if saved:
        try:
            domain = domains.normalize_domain(saved)
        except domains.DomainError as exc:
            error = str(exc)
    return {
        "address": domains.store_address(store),
        "domain": saved,
        "domain_error": error,
        "status": store.custom_domain_status if domain else "",
        "checked_at": store.custom_domain_checked_at.isoformat() if store.custom_domain_checked_at else None,
        "verified_at": store.custom_domain_verified_at.isoformat() if store.custom_domain_verified_at else None,
        "is_apex": bool(domain) and domains.is_apex(domain),
        "apex_supported": bool(domains.apex_ip()),
        "records": domains.dns_records(store, domain) if domain else [],
        "plan_allows": allowed,
        "plan_name": plan_name,
        "check": check,
    }


def _run_domain_check(store):
    from django.utils import timezone
    from apps.tenants import domains

    result = domains.check_domain(store, store.custom_domain)
    now = timezone.now()
    store.custom_domain_checked_at = now
    store.custom_domain_status = "connected" if result["connected"] else "pending"
    if result["connected"] and not store.custom_domain_verified_at:
        store.custom_domain_verified_at = now
    store.save(update_fields=["custom_domain_status", "custom_domain_checked_at", "custom_domain_verified_at", "updated_at"])
    return result


class MerchantDomainView(APIView):
    """The store's custom domain: see it with its DNS records, connect a new one, or remove it."""

    permission_classes = [HasStoreMembership]

    def get(self, request):
        return Response(_domain_json(request.merchant_store))

    def put(self, request):
        from apps.tenants import domains
        from apps.tenants.models import Store

        store = request.merchant_store
        allowed, _ = _domain_plan(store)
        if not allowed:
            return Response({"detail": "Custom domains are part of the Growth and Scale plans."}, status=status.HTTP_403_FORBIDDEN)
        try:
            domain = domains.normalize_domain((request.data or {}).get("domain", ""))
        except domains.DomainError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        if Store.objects.filter(custom_domain__in=domains.host_variants(domain)).exclude(pk=store.pk).exists():
            return Response(
                {"detail": "This domain is already connected to another Zellpro store. Contact support if it's yours."},
                status=status.HTTP_409_CONFLICT,
            )
        if domain != store.custom_domain:
            store.custom_domain = domain
            store.custom_domain_status = "pending"
            store.custom_domain_checked_at = None
            store.custom_domain_verified_at = None
            store.save(update_fields=["custom_domain", "custom_domain_status", "custom_domain_checked_at", "custom_domain_verified_at", "updated_at"])
        return Response(_domain_json(store, _run_domain_check(store)))

    def delete(self, request):
        store = request.merchant_store
        store.custom_domain = None
        store.custom_domain_status = ""
        store.custom_domain_checked_at = None
        store.custom_domain_verified_at = None
        store.save(update_fields=["custom_domain", "custom_domain_status", "custom_domain_checked_at", "custom_domain_verified_at", "updated_at"])
        return Response(_domain_json(store))


class MerchantDomainCheckView(APIView):
    """Looks up the domain's DNS records now."""

    permission_classes = [HasStoreMembership]

    def post(self, request):
        from apps.tenants import domains

        store = request.merchant_store
        if not store.custom_domain:
            return Response({"detail": "Connect a domain first."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            domains.normalize_domain(store.custom_domain)
        except domains.DomainError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(_domain_json(store, _run_domain_check(store)))


class PublicDomainTlsAllowedView(APIView):
    """For the web server's on-demand HTTPS (e.g. Caddy `ask`): 200 only for domains connected to an active store."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        from apps.tenants import domains
        from apps.tenants.models import Store

        try:
            domain = domains.normalize_domain(request.GET.get("domain", ""))
        except domains.DomainError:
            return Response({"allowed": False}, status=status.HTTP_404_NOT_FOUND)
        if Store.objects.filter(custom_domain__in=domains.host_variants(domain), is_active=True).exists():
            return Response({"allowed": True})
        return Response({"allowed": False}, status=status.HTTP_404_NOT_FOUND)
