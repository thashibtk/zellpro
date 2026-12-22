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
                    "subheadline": "Shop our curated collection with fast DTDC delivery and Cash on Delivery.",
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
                        {"title": "Fast DTDC Shipping", "subtitle": "Live WhatsApp tracking"},
                        {"title": "COD Available", "subtitle": "Pay at your doorstep"},
                        {"title": "Secure Checkout", "subtitle": "100% authentic products"},
                    ]
                },
            },
        ],
    }


def store_logo_upload_path(instance, filename: str) -> str:
    return f"tenants/{instance.slug}/branding/{filename}"


class Store(models.Model):
    slug = models.SlugField(max_length=64, unique=True)
    name = models.CharField(max_length=120)
    tagline = models.CharField(max_length=200, blank=True)
    custom_domain = models.CharField(max_length=255, unique=True, null=True, blank=True)
    logo = models.ImageField(upload_to=store_logo_upload_path, null=True, blank=True)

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
    flat_shipping_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)

    theme_config = models.JSONField(default=default_theme_config)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if self.logo and hasattr(self.logo, "file") and not str(self.logo.name).endswith(".webp"):
            self.logo = optimize_image_to_webp(self.logo, max_width=600)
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
