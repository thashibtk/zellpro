from django.db import models
from django.utils import timezone
from apps.tenants.models import Store


class SaaSPlan(models.Model):
    slug = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)
    monthly_price_inr = models.DecimalField(max_digits=10, decimal_places=2)
    cashfree_plan_id = models.CharField(max_length=100, blank=True)

    max_products = models.PositiveIntegerField(default=50)
    custom_domain_enabled = models.BooleanField(default=False)
    dtdc_enabled = models.BooleanField(default=True)
    whatsapp_enabled = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["monthly_price_inr"]

    def __str__(self):
        return f"{self.name} (₹{self.monthly_price_inr}/mo)"


class MerchantSubscription(models.Model):
    STATUS_TRIALING = "trialing"
    STATUS_ACTIVE = "active"
    STATUS_ON_HOLD = "on_hold"
    STATUS_CANCELLED = "cancelled"
    STATUS_EXPIRED = "expired"
    STATUS_CHOICES = [
        (STATUS_TRIALING, "Trialing"),
        (STATUS_ACTIVE, "Active"),
        (STATUS_ON_HOLD, "On Hold"),
        (STATUS_CANCELLED, "Cancelled"),
        (STATUS_EXPIRED, "Expired"),
    ]

    store = models.OneToOneField(Store, on_delete=models.CASCADE, related_name="subscription")
    plan = models.ForeignKey(SaaSPlan, on_delete=models.PROTECT, related_name="subscriptions")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_TRIALING)

    cashfree_subscription_id = models.CharField(max_length=120, blank=True, db_index=True)
    cashfree_auth_link = models.URLField(blank=True)

    trial_ends_at = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def is_currently_active(self) -> bool:
        now = timezone.now()
        if self.status == self.STATUS_ACTIVE:
            return not self.current_period_end or self.current_period_end >= now
        if self.status == self.STATUS_TRIALING:
            return not self.trial_ends_at or self.trial_ends_at >= now
        return False

    def __str__(self):
        return f"{self.store.slug} - {self.plan.slug} ({self.status})"
