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

        serializer = StoreSerializer(store, data=data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class MerchantThemeUpdateView(APIView):
    """Save JSON-driven storefront layout, colors, and sections."""

    permission_classes = [HasStoreMembership]

    def patch(self, request):
        store = request.merchant_store
        theme_config = request.data.get("theme_config")
        if not isinstance(theme_config, dict):
            return Response({"detail": "theme_config must be a JSON object."}, status=status.HTTP_400_BAD_REQUEST)
        store.theme_config = theme_config
        store.save(update_fields=["theme_config", "updated_at"])
        return Response({"theme_config": store.theme_config})


class PublicStorefrontResolveView(APIView):
    """Public endpoint used by Next.js middleware & storefront SSR to load tenant config."""

    permission_classes = [AllowAny]

    def get(self, request):
        slug = request.GET.get("slug", "")
        host = request.GET.get("host", "") or request.headers.get("X-Store-Host", "")
        store = resolve_store_from_host_or_slug(host=host, slug=slug) or getattr(request, "tenant", None)
        if not store:
            return Response({"detail": "Store not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(StoreSerializer(store, context={"request": request}).data)
