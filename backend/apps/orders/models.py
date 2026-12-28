import uuid
from django.db import models
from apps.catalog.models import Product, ProductVariant
from apps.tenants.models import Store


class Order(models.Model):
    PAYMENT_COD = "COD"
    PAYMENT_PREPAID = "PREPAID"
    PAYMENT_CHOICES = [
        (PAYMENT_COD, "Cash on Delivery"),
        (PAYMENT_PREPAID, "Prepaid"),
    ]

    # payment_status values
    PAY_PENDING = "pending"  # legacy / manual
    PAY_COD_PENDING = "cod_pending"  # COD: collect on delivery
    PAY_AWAITING = "awaiting_payment"  # online/UPI order created, customer has not paid yet
    PAY_VERIFYING = "verification_pending"  # UPI & Notify: customer sent a UTR, seller must check
    PAY_PAID = "paid"
    PAY_FAILED = "failed"
    PAY_PARTIALLY_REFUNDED = "partially_refunded"
    PAY_REFUNDED = "refunded"

    STATUS_PENDING = "pending"
    STATUS_CONFIRMED = "confirmed"
    STATUS_PACKED = "packed"
    STATUS_SHIPPED = "shipped"
    STATUS_OUT_FOR_DELIVERY = "out_for_delivery"
    STATUS_DELIVERED = "delivered"
    STATUS_CANCELLED = "cancelled"
    STATUS_RTO = "rto"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_CONFIRMED, "Confirmed"),
        (STATUS_PACKED, "Packed"),
        (STATUS_SHIPPED, "Shipped"),
        (STATUS_OUT_FOR_DELIVERY, "Out for Delivery"),
        (STATUS_DELIVERED, "Delivered"),
        (STATUS_CANCELLED, "Cancelled"),
        (STATUS_RTO, "RTO"),
    ]

    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name="orders")
    order_number = models.CharField(max_length=40, unique=True, db_index=True)

    customer_name = models.CharField(max_length=120)
    customer_phone = models.CharField(max_length=20)
    customer_email = models.EmailField(blank=True)

    shipping_address = models.TextField()
    shipping_city = models.CharField(max_length=80)
    shipping_state = models.CharField(max_length=80)
    shipping_pincode = models.CharField(max_length=12)

    payment_method = models.CharField(max_length=16, choices=PAYMENT_CHOICES, default=PAYMENT_COD)
    payment_status = models.CharField(max_length=20, default="pending")  # see PAY_* above
    # Which seller gateway collected the money: "", razorpay, cashfree, upi_manual
    payment_gateway = models.CharField(max_length=20, blank=True)
    # Convenience fee for the chosen online/UPI method (included in total_amount)
    payment_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    amount_refunded = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    cod_verified = models.BooleanField(default=False)

    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default=STATUS_CONFIRMED)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    shipping_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    cod_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    total_weight_grams = models.PositiveIntegerField(default=500)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    @staticmethod
    def generate_order_number(store_slug: str) -> str:
        prefix = store_slug[:4].upper()
        return f"ZP-{prefix}-{uuid.uuid4().hex[:6].upper()}"

    def __str__(self):
        return f"{self.order_number} ({self.store.slug})"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    variant = models.ForeignKey(ProductVariant, on_delete=models.SET_NULL, null=True, blank=True)
    title = models.CharField(max_length=200)
    variant_title = models.CharField(max_length=120, blank=True)
    sku = models.CharField(max_length=80, blank=True)
    hsn_code = models.CharField(max_length=20, blank=True)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)
    line_total = models.DecimalField(max_digits=10, decimal_places=2)
