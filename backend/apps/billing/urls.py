from django.urls import path
from apps.billing.views import (
    CashfreeWebhookView,
    CurrentSubscriptionView,
    PlanListView,
    SubscribeCashfreeView,
)

urlpatterns = [
    path("plans/", PlanListView.as_view(), name="billing-plans"),
    path("subscription/", CurrentSubscriptionView.as_view(), name="billing-current"),
    path("subscribe/", SubscribeCashfreeView.as_view(), name="billing-subscribe"),
    path("webhooks/cashfree/", CashfreeWebhookView.as_view(), name="cashfree-webhook"),
]
