from django.utils.text import slugify
from rest_framework import serializers
from apps.catalog.models import Category, Product, ProductImage, ProductVariant


class CategorySerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True)
    image_url = serializers.SerializerMethodField()
    products_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "subtitle", "image", "image_url", "products_count"]
        extra_kwargs = {"image": {"write_only": True, "required": False}}

    def get_image_url(self, obj):
        request = self.context.get("request")
        if obj.image:
            return request.build_absolute_uri(obj.image.url) if request else obj.image.url
        first_img = ProductImage.objects.filter(product__category=obj).first()
        if first_img and first_img.image:
            return request.build_absolute_uri(first_img.image.url) if request else first_img.image.url
        return None

    def get_products_count(self, obj):
        return obj.products.count()

    def validate(self, attrs):
        if not attrs.get("slug") and attrs.get("name"):
            attrs["slug"] = slugify(attrs["name"]) or "category"
        return attrs


class ProductVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = ["id", "title", "sku", "price", "stock_qty"]


class ProductImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ["id", "url", "alt_text", "sort_order"]

    def get_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url


class ProductSerializer(serializers.ModelSerializer):
    variants = ProductVariantSerializer(many=True, required=False)
    images = ProductImageSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    orders_count = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "category",
            "category_name",
            "title",
            "slug",
            "description",
            "base_price",
            "compare_at_price",
            "sku",
            "stock_qty",
            "weight_grams",
            "hsn_code",
            "gst_rate",
            "features",
            "specifications",
            "views_count",
            "is_active",
            "variants",
            "images",
            "orders_count",
            "created_at",
        ]
        read_only_fields = ["id", "slug", "created_at"]

    def get_orders_count(self, obj):
        from apps.orders.models import OrderItem
        return OrderItem.objects.filter(product=obj).count()

    def create(self, validated_data):
        variants_data = validated_data.pop("variants", [])
        store = validated_data["store"]
        base_slug = slugify(validated_data["title"]) or "product"
        candidate = base_slug
        idx = 1
        while Product.objects.filter(store=store, slug=candidate).exists():
            candidate = f"{base_slug}-{idx}"
            idx += 1
        validated_data["slug"] = candidate

        product = Product.objects.create(**validated_data)
        for v in variants_data:
            ProductVariant.objects.create(product=product, **v)
        return product

    def update(self, instance, validated_data):
        variants_data = validated_data.pop("variants", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        if variants_data is not None:
            instance.variants.all().delete()
            for v in variants_data:
                ProductVariant.objects.create(product=instance, **v)
        return instance


class PublicProductSerializer(ProductSerializer):
    """What shoppers may see: no sales counts, views, weights or tax codes (and no extra queries)."""

    class Meta(ProductSerializer.Meta):
        fields = [
            "id",
            "category",
            "category_name",
            "title",
            "slug",
            "description",
            "base_price",
            "compare_at_price",
            "stock_qty",
            "gst_rate",
            "features",
            "specifications",
            "variants",
            "images",
        ]


class PublicCategorySerializer(CategorySerializer):
    class Meta(CategorySerializer.Meta):
        fields = ["id", "name", "slug", "subtitle", "image_url", "products_count"]

    def get_products_count(self, obj):
        return obj.products.filter(is_active=True).count()
