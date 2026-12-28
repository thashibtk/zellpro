from django.db import models
from django.conf import settings
from apps.common.images import optimize_image_to_webp


def default_theme_config():
    """Default JSON-driven storefront layout that merchants can customize without code."""
    return {
        "brand_color": "#162338",
        "accent_color": "#04CE78",
        "background_color": "#FAFAF8",
        "font_family": "Plus Jakarta Sans",
        "announcement_bar": {
            "enabled": True,
            "text": "Free shipping on prepaid orders above ₹999 • COD Available",
        },
        "sections": [
            {
                "id": "hero-1",
                "type": "hero_banner",
                "enabled": True,
                "props": {
                    "headline": "Crafted for Everyday Quality",
                    "subheadline": "Shop our curated collection with fast, tracked delivery across India.",
                    "cta_text": "Shop Now",
                    "cta_href": "#catalog",
                },
            },
            {
                "id": "grid-1",
                "type": "product_grid",
                "enabled": True,
                "props": {
                    "title": "Featured Products",
                    "columns": 4,
                },
            },
            {
                "id": "trust-1",
                "type": "trust_badges",
                "enabled": True,
                "props": {
                    "items": [
                        {"title": "Fast Shipping", "subtitle": "Tracked delivery with WhatsApp updates"},
                        {"title": "Cash on Delivery", "subtitle": "Pay when your order arrives"},
                        {"title": "Secure Checkout", "subtitle": "UPI, cards & netbanking"},
                    ]
                },
            },
        ],
    }


def make_favicon_png(uploaded_file):
    """Square 64x64 PNG (transparent padding) from any PNG/ICO/JPG/WebP upload."""
    from io import BytesIO
    from pathlib import Path
    from django.core.files.base import ContentFile
    from PIL import Image

    uploaded_file.seek(0)
    with Image.open(uploaded_file) as img:
        img = img.convert("RGBA")
        img.thumbnail((64, 64), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        canvas.paste(img, ((64 - img.width) // 2, (64 - img.height) // 2), img)
        buf = BytesIO()
        canvas.save(buf, format="PNG")
    stem = Path(getattr(uploaded_file, "name", "icon")).stem[:40]
    return ContentFile(buf.getvalue(), name=f"{stem}-favicon.png")


def store_logo_upload_path(instance, filename: str) -> str:
    return f"tenants/{instance.slug}/branding/{filename}"


class Store(models.Model):
    slug = models.SlugField(max_length=64, unique=True)
    name = models.CharField(max_length=120)
    tagline = models.CharField(max_length=200, blank=True)
    custom_domain = models.CharField(max_length=255, unique=True, null=True, blank=True)
    # Result of the last DNS check of custom_domain ("" = never checked, "pending", "connected")
    custom_domain_status = models.CharField(max_length=20, blank=True, default="")
    custom_domain_checked_at = models.DateTimeField(null=True, blank=True)
    custom_domain_verified_at = models.DateTimeField(null=True, blank=True)
    logo = models.ImageField(upload_to=store_logo_upload_path, null=True, blank=True)
    # Browser-tab icon, stored as a 64x64 PNG
    favicon = models.ImageField(upload_to=store_logo_upload_path, null=True, blank=True)

    support_phone = models.CharField(max_length=20, blank=True)
    support_email = models.EmailField(blank=True)

    # Pickup & GST details for DTDC + Invoices
    pickup_address = models.TextField(blank=True)
    pickup_city = models.CharField(max_length=80, blank=True)
    pickup_state = models.CharField(max_length=80, blank=True)
    pickup_pincode = models.CharField(max_length=12, blank=True)
    gstin = models.CharField(max_length=20, blank=True)

    cod_enabled = models.BooleanField(default=True)
    cod_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    # Optional COD limits on the order value (blank = no limit)
    cod_min_order_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    cod_max_order_value = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    flat_shipping_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)

    theme_config = models.JSONField(default=default_theme_config)
    # Unpublished changes from the visual editor (only the design keys it owns). None = no draft.
    theme_draft = models.JSONField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        # Only process freshly uploaded images. (Checking `.file` would open the stored file and
        # leave it open, which blocks deleting it later on Windows.)
        if self.logo and not getattr(self.logo, "_committed", True) and not str(self.logo.name).endswith(".webp"):
            self.logo = optimize_image_to_webp(self.logo, max_width=600)
        if self.favicon and not getattr(self.favicon, "_committed", True) and not str(self.favicon.name).endswith("-favicon.png"):
            self.favicon = make_favicon_png(self.favicon)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} ({self.slug})"


class StoreMember(models.Model):
    ROLE_OWNER = "owner"
    ROLE_MANAGER = "manager"
    ROLE_PACKER = "packer"
    ROLE_CHOICES = [
        (ROLE_OWNER, "Owner"),
        (ROLE_MANAGER, "Manager"),
        (ROLE_PACKER, "Warehouse / Packer"),
    ]

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="store_memberships")
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_OWNER)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("store", "user")

    def __str__(self):
        return f"{self.user} -> {self.store.slug} ({self.role})"


def store_media_upload_path(instance, filename: str) -> str:
    return f"tenants/{instance.store.slug}/media/{filename}"


class StoreMedia(models.Model):
    """Images a seller uploads for storefront sections (banners, slideshows, image-with-text…)."""

    MAX_PER_STORE = 300

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="media")
    image = models.ImageField(upload_to=store_media_upload_path)
    width = models.PositiveIntegerField(default=0)
    height = models.PositiveIntegerField(default=0)
    alt_text = models.CharField(max_length=160, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if self.image and not getattr(self.image, "_committed", True) and not str(self.image.name).endswith(".webp"):
            self.image = optimize_image_to_webp(self.image, max_width=2400)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.store.slug}: {self.image.name}"


def store_video_upload_path(instance, filename: str) -> str:
    return f"tenants/{instance.store.slug}/videos/{filename}"


class StoreVideo(models.Model):
    """Short video files a seller uploads for banners and video sections."""

    MAX_PER_STORE = 30
    MAX_BYTES = 50 * 1024 * 1024

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="videos")
    file = models.FileField(upload_to=store_video_upload_path)
    name = models.CharField(max_length=160, blank=True)
    size_bytes = models.PositiveBigIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.store.slug}: {self.file.name}"


class ThemeVersion(models.Model):
    """A snapshot of the editor-owned part of a store's design, saved each time it is published."""

    MAX_PER_STORE = 20

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="theme_versions")
    snapshot = models.JSONField(default=dict)
    label = models.CharField(max_length=120, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.store.slug}: {self.label or self.created_at:%Y-%m-%d %H:%M}"
