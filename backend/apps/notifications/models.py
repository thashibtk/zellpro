from django.db import models
from apps.common.encryption import decrypt_secret, encrypt_secret
from apps.tenants.models import Store


def default_whatsapp_templates():
    return {
        "order_confirmed": "order_confirmed",
        "cod_verification": "cod_verification",
        "order_shipped": "order_shipped",
        "out_for_delivery": "out_for_delivery",
        "order_delivered": "order_delivered",
    }


class WhatsAppConfig(models.Model):
    """Bring-Your-Own WhatsApp Business Cloud API credentials per merchant store."""

    store = models.OneToOneField(Store, on_delete=models.CASCADE, related_name="whatsapp_config")
    waba_id = models.CharField(max_length=80, blank=True)
    phone_number_id = models.CharField(max_length=80, blank=True)
    encrypted_access_token = models.TextField(blank=True)
    is_enabled = models.BooleanField(default=False)
    templates = models.JSONField(default=default_whatsapp_templates)
    updated_at = models.DateTimeField(auto_now=True)

    def set_access_token(self, raw_token: str):
        self.encrypted_access_token = encrypt_secret(raw_token)

    def get_access_token(self) -> str:
        return decrypt_secret(self.encrypted_access_token)

    def __str__(self):
        return f"WhatsAppConfig({self.store.slug}, enabled={self.is_enabled})"


class NotificationLog(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="notification_logs")
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notification_logs",
    )
    recipient_phone = models.CharField(max_length=25)
    event = models.CharField(max_length=40)
    template_name = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=20, default="queued")  # sent / failed / skipped
    provider_message_id = models.CharField(max_length=120, blank=True)
    error_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
