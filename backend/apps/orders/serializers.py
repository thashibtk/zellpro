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
            "cod_verified",
            "status",
            "subtotal",
            "tax_amount",
            "shipping_fee",
            "cod_fee",
            "total_amount",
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
    notes = serializers.CharField(required=False, allow_blank=True)
    items = CheckoutItemInputSerializer(many=True, min_length=1)

    @transaction.atomic
    def create_order_for_store(self, store):
        data = self.validated_data
        if data["payment_method"] == Order.PAYMENT_COD and not store.cod_enabled:
            raise serializers.ValidationError({"payment_method": "Cash on Delivery is disabled for this store."})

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
        cod_fee = (store.cod_fee or Decimal("0.00")) if data["payment_method"] == Order.PAYMENT_COD else Decimal("0.00")
        total_amount = subtotal + tax_total + shipping_fee + cod_fee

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
            payment_status="cod_pending" if data["payment_method"] == Order.PAYMENT_COD else "paid",
            status=Order.STATUS_CONFIRMED,
            subtotal=subtotal,
            tax_amount=tax_total,
            shipping_fee=shipping_fee,
            cod_fee=cod_fee,
            total_amount=total_amount,
            total_weight_grams=max(100, total_weight),
            notes=data.get("notes", ""),
        )
        OrderItem.objects.bulk_create([OrderItem(order=order, **ri) for ri in resolved_items])
        return order
