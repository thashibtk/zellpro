from django.urls import path
from apps.tenants.views import (
    MerchantLoginView,
    MerchantSignupView,
    MerchantStoreDetailView,
    MerchantThemeUpdateView,
    PublicStorefrontResolveView,
)

urlpatterns = [
    path("auth/signup/", MerchantSignupView.as_view(), name="merchant-signup"),
    path("auth/login/", MerchantLoginView.as_view(), name="merchant-login"),
    path("store/", MerchantStoreDetailView.as_view(), name="merchant-store"),
    path("store/theme/", MerchantThemeUpdateView.as_view(), name="merchant-store-theme"),
    path("storefront/resolve/", PublicStorefrontResolveView.as_view(), name="storefront-resolve"),
]
