from django.urls import path
from apps.notifications.views import (
    MerchantActivityFeedView,
    NotificationLogListView,
    WhatsAppConfigView,
    WhatsAppTestMessageView,
)

urlpatterns = [
    path("whatsapp/config/", WhatsAppConfigView.as_view(), name="whatsapp-config"),
    path("whatsapp/test/", WhatsAppTestMessageView.as_view(), name="whatsapp-test"),
    path("logs/", NotificationLogListView.as_view(), name="notification-logs"),
    path("feed/", MerchantActivityFeedView.as_view(), name="notification-feed"),
]
