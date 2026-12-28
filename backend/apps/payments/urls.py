from django.urls import path
from apps.payments import views

urlpatterns = [
    # Merchant dashboard
    path("methods/", views.PaymentMethodsView.as_view(), name="payment-methods"),
    path("methods/<str:provider>/", views.PaymentMethodUpdateView.as_view(), name="payment-method-update"),
    path("orders/<int:pk>/refund/", views.OrderRefundView.as_view(), name="order-refund"),
    path("orders/<int:pk>/upi-review/", views.OrderUpiReviewView.as_view(), name="order-upi-review"),
    path("orders/<int:pk>/sync/", views.OrderPaymentSyncView.as_view(), name="order-payment-sync"),
    # Storefront (public)
    path("storefront/verify/", views.StorefrontPaymentVerifyView.as_view(), name="storefront-payment-verify"),
    path("storefront/pay/", views.StorefrontPaymentRestartView.as_view(), name="storefront-payment-restart"),
    path("storefront/upi/submit/", views.StorefrontUpiSubmitView.as_view(), name="storefront-upi-submit"),
    # Gateway webhooks — each seller pastes their own URL into their gateway dashboard
    path("webhooks/razorpay/<slug:store_slug>/", views.RazorpayWebhookView.as_view(), name="webhook-razorpay"),
    path("webhooks/cashfree/<slug:store_slug>/", views.CashfreeWebhookView.as_view(), name="webhook-cashfree"),
]
