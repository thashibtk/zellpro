from decimal import Decimal
from django.db import transaction
from rest_framework import serializers
from apps.catalog.models import Product, ProductVariant
from apps.orders.models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "title",
            "variant_title",
            "sku",
            "hsn_code",
            "gst_rate",
            "unit_price",
            "quantity",
            "line_total",
            "image_url",
        ]

    def get_image_url(self, obj):
        if not obj.product:
            return None
        first_img = obj.product.images.first()
        if not first_img or not first_img.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(first_img.image.url) if request else first_img.image.url


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    awb_number = serializers.SerializerMethodField()
    courier_provider = serializers.SerializerMethodField()
    courier_name = serializers.SerializerMethodField()
    shipment_status = serializers.SerializerMethodField()
    tracking_history = serializers.SerializerMethodField()
    payments = serializers.SerializerMethodField()
    refunds = serializers.SerializerMethodField()
    refundable_amount = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_name",
            "customer_phone",
            "customer_email",
            "shipping_address",
            "shipping_city",
            "shipping_state",
            "shipping_pincode",
            "payment_method",
            "payment_status",
            "payment_gateway",
            "cod_verified",
            "status",
            "subtotal",
            "tax_amount",
            "shipping_fee",
            "cod_fee",
            "payment_fee",
            "total_amount",
            "amount_refunded",
            "refundable_amount",
            "payments",
            "refunds",
            "total_weight_grams",
            "notes",
            "items",
            "awb_number",
            "courier_provider",
            "courier_name",
            "shipment_status",
            "tracking_history",
            "created_at",
        ]

    def get_awb_number(self, obj):
        shipment = getattr(obj, "shipment", None)
        return shipment.awb_number if shipment else None

    def get_courier_provider(self, obj):
        shipment = getattr(obj, "shipment", None)
        return shipment.provider if shipment else None

    def get_courier_name(self, obj):
        shipment = getattr(obj, "shipment", None)
        return shipment.courier_name if shipment else None

    def get_shipment_status(self, obj):
        shipment = getattr(obj, "shipment", None)
        return shipment.status if shipment else None

    def get_tracking_history(self, obj):
        shipment = getattr(obj, "shipment", None)
        return shipment.tracking_history if shipment else []

    def get_payments(self, obj):
        return [
            {
                "id": p.id,
                "provider": p.provider,
                "amount": str(p.amount),
                "status": p.status,
                "test_mode": p.test_mode,
                "gateway_order_id": p.gateway_order_id,
                "gateway_payment_id": p.gateway_payment_id,
                "utr": p.utr,
                "error": p.error,
                "created_at": p.created_at.isoformat(),
            }
            for p in obj.payments.all()
        ]

    def get_refunds(self, obj):
        return [
            {
                "id": r.id,
                "provider": r.provider,
                "amount": str(r.amount),
                "status": r.status,
                "reason": r.reason,
                "gateway_refund_id": r.gateway_refund_id,
                "error": r.error,
                "created_by": r.created_by,
                "created_at": r.created_at.isoformat(),
            }
            for r in obj.refunds.all()
        ]

    def get_refundable_amount(self, obj):
        from apps.payments.logic import refundable_amount

        return str(refundable_amount(obj))


class CheckoutItemInputSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    variant_id = serializers.IntegerField(required=False, allow_null=True)
    quantity = serializers.IntegerField(min_value=1, max_value=100)


class PublicCheckoutSerializer(serializers.Serializer):
    customer_name = serializers.CharField(max_length=120)
    customer_phone = serializers.CharField(max_length=20)
    customer_email = serializers.EmailField(required=False, allow_blank=True)
    shipping_address = serializers.CharField()
    shipping_city = serializers.CharField(max_length=80)
    shipping_state = serializers.CharField(max_length=80)
    shipping_pincode = serializers.CharField(max_length=12)
    payment_method = serializers.ChoiceField(choices=[Order.PAYMENT_COD, Order.PAYMENT_PREPAID], default=Order.PAYMENT_COD)
    # Preferred: "cod", "razorpay", "cashfree" or "upi_manual". If omitted, payment_method=COD means "cod".
    payment_option = serializers.ChoiceField(
        choices=["cod", "razorpay", "cashfree", "upi_manual"], required=False, allow_blank=True
    )
    notes = serializers.CharField(required=False, allow_blank=True)
    items = CheckoutItemInputSerializer(many=True, min_length=1)

    def validate(self, attrs):
        option = attrs.get("payment_option") or ""
        if not option:
            if attrs.get("payment_method", Order.PAYMENT_COD) != Order.PAYMENT_COD:
                raise serializers.ValidationError(
                    {"payment_option": "Choose how to pay online (razorpay, cashfree or upi_manual)."}
                )
            option = "cod"
        attrs["payment_option"] = option
        attrs["payment_method"] = Order.PAYMENT_COD if option == "cod" else Order.PAYMENT_PREPAID
        return attrs

    @transaction.atomic
    def create_order_for_store(self, store):
        from apps.payments.logic import quote_payment_option
        from apps.payments.services.base import PaymentGatewayError

        data = self.validated_data
        option = data["payment_option"]

        subtotal = Decimal("0.00")
        tax_total = Decimal("0.00")
        total_weight = 0
        resolved_items = []

        for item in data["items"]:
            product = Product.objects.select_for_update().filter(
                store=store, pk=item["product_id"], is_active=True
            ).first()
            if not product:
                raise serializers.ValidationError({"items": f"Product {item['product_id']} not found."})

            variant = None
            unit_price = product.base_price
            sku = product.sku
            variant_title = ""

            if item.get("variant_id"):
                variant = ProductVariant.objects.select_for_update().filter(
                    product=product, pk=item["variant_id"]
                ).first()
                if not variant:
                    raise serializers.ValidationError({"items": f"Variant {item['variant_id']} not found."})
                unit_price = variant.price
                sku = variant.sku or product.sku
                variant_title = variant.title
                if variant.stock_qty < item["quantity"]:
                    raise serializers.ValidationError({"items": f"Insufficient stock for {product.title} ({variant.title})."})
                variant.stock_qty -= item["quantity"]
                variant.save(update_fields=["stock_qty"])
            else:
                if product.stock_qty < item["quantity"]:
                    raise serializers.ValidationError({"items": f"Insufficient stock for {product.title}."})
                product.stock_qty -= item["quantity"]
                product.save(update_fields=["stock_qty"])

            qty = item["quantity"]
            line_total = unit_price * qty
            line_tax = (line_total * (product.gst_rate or Decimal("0"))) / Decimal("100")
            subtotal += line_total
            tax_total += line_tax
            total_weight += (product.weight_grams or 500) * qty

            resolved_items.append({
                "product": product,
                "variant": variant,
                "title": product.title,
                "variant_title": variant_title,
                "sku": sku,
                "hsn_code": product.hsn_code,
                "gst_rate": product.gst_rate,
                "unit_price": unit_price,
                "quantity": qty,
                "line_total": line_total,
            })

        shipping_fee = store.flat_shipping_fee or Decimal("0.00")
        order_value = subtotal + tax_total + shipping_fee
        try:
            extra_charge, _cfg = quote_payment_option(store, option, order_value)
        except PaymentGatewayError as exc:
            raise serializers.ValidationError({"payment_option": str(exc)})
        cod_fee = extra_charge if option == "cod" else Decimal("0.00")
        payment_fee = Decimal("0.00") if option == "cod" else extra_charge
        total_amount = order_value + cod_fee + payment_fee
        is_cod = option == "cod"

        order = Order.objects.create(
            store=store,
            order_number=Order.generate_order_number(store.slug),
            customer_name=data["customer_name"],
            customer_phone=data["customer_phone"],
            customer_email=data.get("customer_email", ""),
            shipping_address=data["shipping_address"],
            shipping_city=data["shipping_city"],
            shipping_state=data["shipping_state"],
            shipping_pincode=data["shipping_pincode"],
            payment_method=data["payment_method"],
            # Online/UPI orders stay "pending / awaiting payment" until the money is confirmed.
            payment_status=Order.PAY_COD_PENDING if is_cod else Order.PAY_AWAITING,
            payment_gateway="" if is_cod else option,
            status=Order.STATUS_CONFIRMED if is_cod else Order.STATUS_PENDING,
            subtotal=subtotal,
            tax_amount=tax_total,
            shipping_fee=shipping_fee,
            cod_fee=cod_fee,
            payment_fee=payment_fee,
            total_amount=total_amount,
            total_weight_grams=max(100, total_weight),
            notes=data.get("notes", ""),
        )
        OrderItem.objects.bulk_create([OrderItem(order=order, **ri) for ri in resolved_items])
        return order
