"""Store checkout payments: each seller connects their OWN gateway account.

Money from Razorpay / Cashfree goes straight to the seller's bank. Zellpro only keeps
the seller's API keys (encrypted) and records payment attempts and refunds.
"""
import json
from decimal import Decimal
from django.db import models
from apps.common.encryption import decrypt_secret, encrypt_secret
from apps.orders.models import Order
from apps.tenants.models import Store


class PaymentMethodConfig(models.Model):
    PROVIDER_RAZORPAY = "razorpay"
    PROVIDER_CASHFREE = "cashfree"
    PROVIDER_UPI_MANUAL = "upi_manual"
    PROVIDER_CHOICES = [
        (PROVIDER_RAZORPAY, "Razorpay"),
        (PROVIDER_CASHFREE, "Cashfree"),
        (PROVIDER_UPI_MANUAL, "Pay via UPI & Notify"),
    ]
    ONLINE_PROVIDERS = (PROVIDER_RAZORPAY, PROVIDER_CASHFREE)

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="payment_methods")
    provider = models.CharField(max_length=20, choices=PROVIDER_CHOICES)
    is_enabled = models.BooleanField(default=False)
    # Optional convenience fee added to the order total when the customer picks this method.
    extra_charge = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("0.00"))
    # Secrets (API keys, webhook secret) — encrypted at rest.
    encrypted_credentials = models.TextField(blank=True)
    # Non-secret settings: Cashfree "environment", UPI "upi_id"/"payee_name", etc.
    settings = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("store", "provider")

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
        return f"PaymentMethodConfig({self.store.slug}, {self.provider}, enabled={self.is_enabled})"


class Payment(models.Model):
    """One attempt to collect money for an order (an order can have several attempts)."""

    STATUS_CREATED = "created"  # gateway order created, customer has not paid yet
    STATUS_SUBMITTED = "submitted"  # UPI & Notify: customer submitted a UTR, seller must verify
    STATUS_PAID = "paid"
    STATUS_FAILED = "failed"
    STATUS_CHOICES = [
        (STATUS_CREATED, "Created"),
        (STATUS_SUBMITTED, "Submitted for verification"),
        (STATUS_PAID, "Paid"),
        (STATUS_FAILED, "Failed"),
    ]

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="payments")
    provider = models.CharField(max_length=20)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_CREATED)
    test_mode = models.BooleanField(default=False)
    gateway_order_id = models.CharField(max_length=120, blank=True, db_index=True)
    gateway_payment_id = models.CharField(max_length=120, blank=True)
    utr = models.CharField(max_length=40, blank=True)  # UPI reference number (UPI & Notify)
    error = models.CharField(max_length=400, blank=True)
    raw = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Payment({self.order.order_number}, {self.provider}, {self.status})"


class Refund(models.Model):
    STATUS_PENDING = "pending"  # sent to the gateway, money not yet returned
    STATUS_PROCESSED = "processed"
    STATUS_FAILED = "failed"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_PROCESSED, "Processed"),
        (STATUS_FAILED, "Failed"),
    ]

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="refunds")
    payment = models.ForeignKey(Payment, on_delete=models.SET_NULL, null=True, blank=True, related_name="refunds")
    provider = models.CharField(max_length=20)  # razorpay / cashfree / manual
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    reason = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_PENDING)
    gateway_refund_id = models.CharField(max_length=120, blank=True, db_index=True)
    error = models.CharField(max_length=400, blank=True)
    raw = models.JSONField(default=dict, blank=True)
    created_by = models.CharField(max_length=150, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Refund({self.order.order_number}, ₹{self.amount}, {self.status})"
