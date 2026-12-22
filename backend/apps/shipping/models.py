import json
from django.db import models
from apps.common.encryption import decrypt_secret, encrypt_secret
from apps.orders.models import Order
from apps.tenants.models import Store


class CourierConfig(models.Model):
    PROVIDER_DTDC = "dtdc"
    PROVIDER_SHIPROCKET = "shiprocket"
    PROVIDER_DELHIVERY = "delhivery"
    PROVIDER_CHOICES = [
        (PROVIDER_DTDC, "DTDC"),
        (PROVIDER_SHIPROCKET, "Shiprocket"),
        (PROVIDER_DELHIVERY, "Delhivery"),
    ]

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="courier_configs")
    provider = models.CharField(max_length=32, choices=PROVIDER_CHOICES)
    encrypted_credentials = models.TextField(blank=True)
    settings = models.JSONField(default=dict, blank=True)
    is_enabled = models.BooleanField(default=False)
    is_default = models.BooleanField(default=False)
    auto_book_on_confirm = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("store", "provider")
        ordering = ["-is_default", "provider"]

    def set_credentials(self, creds: dict):
        self.encrypted_credentials = encrypt_secret(json.dumps(creds or {}))

    def get_credentials(self) -> dict:
        raw = decrypt_secret(self.encrypted_credentials)
        if not raw:
            return {}
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return {}

    def __str__(self):
        return f"CourierConfig({self.store.slug}, {self.provider}, enabled={self.is_enabled})"


class Shipment(models.Model):
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name="shipment")
    provider = models.CharField(max_length=32, default="shiprocket")
    courier_name = models.CharField(max_length=80, blank=True)
    awb_number = models.CharField(max_length=64, db_index=True)
    label_url = models.URLField(blank=True)
    status = models.CharField(max_length=40, default="booked")  # booked / in_transit / out_for_delivery / delivered / rto
    tracking_history = models.JSONField(default=list)
    raw_response = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.provider}:{self.awb_number} ({self.order.order_number})"
