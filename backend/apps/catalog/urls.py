from django.urls import path
from apps.catalog.views import (
    MerchantCategoryDetailView,
    MerchantCategoryListCreateView,
    MerchantProductDetailView,
    MerchantProductImageUploadView,
    MerchantProductListCreateView,
    PublicStorefrontCategoryListView,
    PublicStorefrontProductListView,
    PublicStorefrontProductViewTrack,
)

urlpatterns = [
    path("categories/", MerchantCategoryListCreateView.as_view(), name="merchant-categories"),
    path("categories/<int:pk>/", MerchantCategoryDetailView.as_view(), name="merchant-category-detail"),
    path("products/", MerchantProductListCreateView.as_view(), name="merchant-products"),
    path("products/<int:pk>/", MerchantProductDetailView.as_view(), name="merchant-product-detail"),
    path("products/<int:pk>/images/", MerchantProductImageUploadView.as_view(), name="merchant-product-images"),
    path("storefront/products/", PublicStorefrontProductListView.as_view(), name="storefront-products"),
    path("storefront/categories/", PublicStorefrontCategoryListView.as_view(), name="storefront-categories"),
    path("storefront/products/<int:pk>/view/", PublicStorefrontProductViewTrack.as_view(), name="storefront-product-view"),
]
