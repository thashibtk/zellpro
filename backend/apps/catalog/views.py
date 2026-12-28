from django.db.models import F
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.catalog.models import Category, Product, ProductImage
from apps.catalog.serializers import (
    CategorySerializer,
    ProductImageSerializer,
    ProductSerializer,
    PublicCategorySerializer,
    PublicProductSerializer,
)
from apps.tenants.middleware import resolve_store_from_host_or_slug
from apps.tenants.permissions import HasActiveSubscription, HasStoreMembership


class MerchantCategoryListCreateView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        cats = Category.objects.filter(store=request.merchant_store)
        return Response(CategorySerializer(cats, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = CategorySerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        base_slug = serializer.validated_data.get("slug") or slugify(serializer.validated_data["name"]) or "category"
        candidate = base_slug
        idx = 1
        while Category.objects.filter(store=request.merchant_store, slug=candidate).exists():
            candidate = f"{base_slug}-{idx}"
            idx += 1
        serializer.validated_data["slug"] = candidate
        cat = Category.objects.create(store=request.merchant_store, **serializer.validated_data)
        return Response(CategorySerializer(cat, context={"request": request}).data, status=status.HTTP_201_CREATED)


class MerchantCategoryDetailView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def _get_object(self, request, pk):
        return Category.objects.filter(store=request.merchant_store, pk=pk).first()

    def get(self, request, pk):
        cat = self._get_object(request, pk)
        if not cat:
            return Response({"detail": "Category not found."}, status=status.HTTP_404_NOT_FOUND)
        data = CategorySerializer(cat, context={"request": request}).data
        prods = cat.products.prefetch_related("variants", "images")
        data["products"] = ProductSerializer(prods, many=True, context={"request": request}).data
        return Response(data)

    def patch(self, request, pk):
        cat = self._get_object(request, pk)
        if not cat:
            return Response({"detail": "Category not found."}, status=status.HTTP_404_NOT_FOUND)

        if str(request.data.get("clear_image", "")).lower() in ("1", "true"):
            cat.image.delete(save=False)
            cat.image = None

        serializer = CategorySerializer(cat, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()

        if "product_ids" in request.data and isinstance(request.data["product_ids"], list):
            target_ids = [int(i) for i in request.data["product_ids"] if str(i).isdigit()]
            Product.objects.filter(store=request.merchant_store, category=cat).exclude(id__in=target_ids).update(category=None)
            Product.objects.filter(store=request.merchant_store, id__in=target_ids).update(category=cat)

        data = CategorySerializer(cat, context={"request": request}).data
        prods = cat.products.prefetch_related("variants", "images")
        data["products"] = ProductSerializer(prods, many=True, context={"request": request}).data
        return Response(data)

    def delete(self, request, pk):
        cat = self._get_object(request, pk)
        if not cat:
            return Response({"detail": "Category not found."}, status=status.HTTP_404_NOT_FOUND)
        cat.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MerchantProductListCreateView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription]

    def get(self, request):
        products = Product.objects.filter(store=request.merchant_store).prefetch_related("variants", "images")
        return Response(ProductSerializer(products, many=True, context={"request": request}).data)

    def post(self, request):
        store = request.merchant_store
        sub = getattr(store, "subscription", None)
        if sub and store.products.count() >= sub.plan.max_products:
            return Response(
                {"detail": f"Product limit ({sub.plan.max_products}) reached for {sub.plan.name} plan."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = ProductSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        product = serializer.save(store=store)
        return Response(ProductSerializer(product, context={"request": request}).data, status=status.HTTP_201_CREATED)


class MerchantProductDetailView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription]

    def _get_object(self, request, pk):
        return (
            Product.objects.filter(store=request.merchant_store, pk=pk)
            .prefetch_related("variants", "images")
            .first()
        )

    def get(self, request, pk):
        product = self._get_object(request, pk)
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ProductSerializer(product, context={"request": request}).data)

    def patch(self, request, pk):
        product = self._get_object(request, pk)
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = ProductSerializer(product, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        product = self._get_object(request, pk)
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        product.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MerchantProductImageUploadView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        product = Product.objects.filter(store=request.merchant_store, pk=pk).first()
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        uploaded = request.FILES.get("image")
        if not uploaded:
            return Response({"detail": "Missing 'image' file field."}, status=status.HTTP_400_BAD_REQUEST)
        if uploaded.size > 5 * 1024 * 1024:
            return Response({"detail": "Max image size is 5 MB."}, status=status.HTTP_400_BAD_REQUEST)

        img = ProductImage.objects.create(
            product=product,
            image=uploaded,
            alt_text=request.data.get("alt_text", product.title),
        )
        return Response(ProductImageSerializer(img, context={"request": request}).data, status=status.HTTP_201_CREATED)


class PublicStorefrontProductListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        store = (
            resolve_store_from_host_or_slug(
                host=request.GET.get("host", "") or request.headers.get("X-Store-Host", ""),
                slug=request.GET.get("slug", ""),
            )
            or getattr(request, "tenant", None)
        )
        if not store:
            return Response({"detail": "Store not found."}, status=status.HTTP_404_NOT_FOUND)
        products = Product.objects.filter(store=store, is_active=True).select_related("category").prefetch_related("variants", "images")
        return Response(PublicProductSerializer(products, many=True, context={"request": request}).data)


class PublicStorefrontCategoryListView(APIView):
    """Categories that have at least one active product, for storefront menus and category pages."""

    permission_classes = [AllowAny]

    def get(self, request):
        store = (
            resolve_store_from_host_or_slug(
                host=request.GET.get("host", "") or request.headers.get("X-Store-Host", ""),
                slug=request.GET.get("slug", ""),
            )
            or getattr(request, "tenant", None)
        )
        if not store:
            return Response({"detail": "Store not found."}, status=status.HTTP_404_NOT_FOUND)
        cats = Category.objects.filter(store=store, products__is_active=True).distinct()
        return Response(PublicCategorySerializer(cats, many=True, context={"request": request}).data)


class PublicStorefrontProductViewTrack(APIView):
    """Increment live product view counter when a shopper inspects a product."""

    permission_classes = [AllowAny]

    def post(self, request, pk):
        updated = Product.objects.filter(pk=pk, is_active=True).update(
            views_count=F("views_count") + 1,
            last_viewed_at=timezone.now(),
        )
        if not updated:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response({"tracked": True})
