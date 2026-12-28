from django.db import models
from apps.common.images import optimize_image_to_webp
from apps.tenants.models import Store


def category_image_upload_path(instance, filename: str) -> str:
    return f"tenants/{instance.store.slug}/categories/{instance.slug}/{filename}"


def product_image_upload_path(instance, filename: str) -> str:
    return f"tenants/{instance.product.store.slug}/products/{instance.product_id}/{filename}"


class Category(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="categories")
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120)
    subtitle = models.CharField(max_length=300, blank=True)
    image = models.ImageField(upload_to=category_image_upload_path, null=True, blank=True)

    class Meta:
        unique_together = ("store", "slug")
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if self.image and not getattr(self.image, "_committed", True) and not str(self.image.name).endswith(".webp"):
            self.image = optimize_image_to_webp(self.image, max_width=1200)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.store.slug}: {self.name}"


class Product(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="products")
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, blank=True, related_name="products")
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220)
    description = models.TextField(blank=True)

    base_price = models.DecimalField(max_digits=10, decimal_places=2)
    compare_at_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    sku = models.CharField(max_length=80, blank=True)
    stock_qty = models.PositiveIntegerField(default=10)
    weight_grams = models.PositiveIntegerField(default=500)
    hsn_code = models.CharField(max_length=20, blank=True)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    features = models.JSONField(default=list, blank=True)
    specifications = models.JSONField(default=dict, blank=True)
    views_count = models.PositiveIntegerField(default=0)
    last_viewed_at = models.DateTimeField(null=True, blank=True)

    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("store", "slug")
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} ({self.store.slug})"


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
    title = models.CharField(max_length=120)  # e.g., "Size M / Black"
    sku = models.CharField(max_length=80, blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    stock_qty = models.PositiveIntegerField(default=10)

    def __str__(self):
        return f"{self.product.title} - {self.title}"


class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to=product_image_upload_path)
    alt_text = models.CharField(max_length=160, blank=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]

    def save(self, *args, **kwargs):
        if self.image and not getattr(self.image, "_committed", True) and not str(self.image.name).endswith(".webp"):
            self.image = optimize_image_to_webp(self.image, max_width=1600)
        super().save(*args, **kwargs)
