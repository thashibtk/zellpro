from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.notifications.models import NotificationLog, WhatsAppConfig, default_whatsapp_templates
from apps.notifications.services.whatsapp import WhatsAppCloudClient
from apps.tenants.permissions import HasStoreMembership


class WhatsAppConfigSerializer(serializers.ModelSerializer):
    access_token = serializers.CharField(write_only=True, required=False, allow_blank=True)
    has_access_token = serializers.SerializerMethodField()

    class Meta:
        model = WhatsAppConfig
        fields = [
            "waba_id",
            "phone_number_id",
            "access_token",
            "has_access_token",
            "is_enabled",
            "templates",
            "updated_at",
        ]

    def get_has_access_token(self, obj):
        return bool(obj.encrypted_access_token)


class NotificationLogSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)

    class Meta:
        model = NotificationLog
        fields = [
            "id",
            "order_number",
            "recipient_phone",
            "event",
            "template_name",
            "status",
            "provider_message_id",
            "error_message",
            "created_at",
        ]


class WhatsAppConfigView(APIView):
    permission_classes = [HasStoreMembership]

    def get(self, request):
        cfg, _ = WhatsAppConfig.objects.get_or_create(
            store=request.merchant_store,
            defaults={"templates": default_whatsapp_templates()},
        )
        return Response(WhatsAppConfigSerializer(cfg).data)

    def put(self, request):
        cfg, _ = WhatsAppConfig.objects.get_or_create(
            store=request.merchant_store,
            defaults={"templates": default_whatsapp_templates()},
        )
        serializer = WhatsAppConfigSerializer(cfg, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        raw_token = serializer.validated_data.pop("access_token", None)
        for attr, val in serializer.validated_data.items():
            setattr(cfg, attr, val)
        if raw_token:
            cfg.set_access_token(raw_token)
        cfg.save()
        return Response(WhatsAppConfigSerializer(cfg).data)


class WhatsAppTestMessageView(APIView):
    permission_classes = [HasStoreMembership]

    def post(self, request):
        phone = request.data.get("phone")
        template_name = request.data.get("template_name", "hello_world")
        if not phone:
            return Response({"detail": "phone is required."}, status=status.HTTP_400_BAD_REQUEST)

        cfg = WhatsAppConfig.objects.filter(store=request.merchant_store).first()
        if not cfg or not cfg.phone_number_id or not cfg.get_access_token():
            return Response(
                {"detail": "Save Phone Number ID and Access Token first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        client = WhatsAppCloudClient(cfg.phone_number_id, cfg.get_access_token())
        try:
            res = client.send_template_message(phone, template_name, [])
            NotificationLog.objects.create(
                store=request.merchant_store,
                recipient_phone=phone,
                event="test_message",
                template_name=template_name,
                status="sent",
                provider_message_id=res.get("message_id", ""),
            )
            return Response({"sent": True, "message_id": res.get("message_id", "")})
        except Exception as exc:
            return Response({"sent": False, "detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class NotificationLogListView(APIView):
    permission_classes = [HasStoreMembership]

    def get(self, request):
        logs = NotificationLog.objects.filter(store=request.merchant_store)[:50]
        return Response(NotificationLogSerializer(logs, many=True).data)


class MerchantActivityFeedView(APIView):
    """Aggregated real-time feed for the Merchant Studio notification bell popover."""

    permission_classes = [HasStoreMembership]

    def get(self, request):
        from apps.catalog.models import Product
        from apps.orders.models import Order

        store = request.merchant_store
        feed = []

        # 1. Recent orders
        recent_orders = (
            Order.objects.filter(store=store)
            .prefetch_related("items__product__images")
            .select_related("shipment")[:10]
        )
        for o in recent_orders:
            first_item = o.items.first()
            thumb = None
            if first_item and first_item.product:
                first_img = first_item.product.images.first()
                if first_img and first_img.image:
                    thumb = request.build_absolute_uri(first_img.image.url)
            feed.append({
                "id": f"order-{o.id}",
                "type": "order",
                "title": f"New order {o.order_number}",
                "highlight": f"₹{o.total_amount} ({o.payment_method})",
                "subtitle": f"from {o.customer_name} • {o.shipping_city}",
                "timestamp": o.created_at.isoformat(),
                "image_url": thumb,
                "href": f"/admin/orders/{o.id}",
            })

            if hasattr(o, "shipment") and o.shipment:
                feed.append({
                    "id": f"ship-{o.shipment.id}",
                    "type": "shipping",
                    "title": f"{o.shipment.courier_name or o.shipment.provider.title()} AWB generated",
                    "highlight": o.shipment.awb_number,
                    "subtitle": f"for {o.order_number}",
                    "timestamp": o.shipment.created_at.isoformat(),
                    "image_url": thumb,
                    "href": "/admin/orders",
                })

        # 1b. UPI payments the seller must verify
        to_verify = Order.objects.filter(store=store, payment_status=Order.PAY_VERIFYING).prefetch_related("payments")[:10]
        for o in to_verify:
            pay = o.payments.filter(provider="upi_manual").order_by("-created_at").first()
            feed.append({
                "id": f"upi-{o.id}-{pay.id if pay else 0}",
                "type": "order",
                "title": f"Verify UPI payment for {o.order_number}",
                "highlight": f"₹{o.total_amount}",
                "subtitle": f"UTR {pay.utr if pay else '-'} • from {o.customer_name}",
                "timestamp": (pay.updated_at if pay else o.updated_at).isoformat(),
                "image_url": None,
                "href": f"/admin/orders/{o.id}",
            })

        # 2. Product view milestones
        viewed_products = (
            Product.objects.filter(store=store, views_count__gt=0)
            .prefetch_related("images")
            .order_by("-views_count")[:10]
        )
        for p in viewed_products:
            first_img = p.images.first()
            thumb = request.build_absolute_uri(first_img.image.url) if first_img and first_img.image else None
            ts = (p.last_viewed_at or p.updated_at).isoformat()
            feed.append({
                "id": f"view-{p.id}",
                "type": "view",
                "title": f"{p.views_count} people viewed",
                "highlight": p.title.upper(),
                "subtitle": "",
                "timestamp": ts,
                "image_url": thumb,
                "href": f"/admin/products/{p.id}",
            })

        feed.sort(key=lambda item: item["timestamp"], reverse=True)
        return Response(feed[:25])
