from django.urls import path
from apps.orders.views import (
    MerchantOrderBulkPrintView,
    MerchantOrderDetailView,
    MerchantOrderListView,
    PublicOrderTrackView,
    PublicStorefrontCheckoutView,
)

urlpatterns = [
    path("orders/", MerchantOrderListView.as_view(), name="merchant-orders"),
    path("orders/<int:pk>/", MerchantOrderDetailView.as_view(), name="merchant-order-detail"),
    path("orders/bulk-print/", MerchantOrderBulkPrintView.as_view(), name="merchant-orders-bulk-print"),
    path("storefront/checkout/", PublicStorefrontCheckoutView.as_view(), name="storefront-checkout"),
    path("storefront/track/", PublicOrderTrackView.as_view(), name="storefront-track"),
]
