from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer
from apps.shipping.models import CourierConfig
from apps.shipping.services.factory import COURIER_PROVIDERS
from apps.shipping.tasks import book_shipment_task
from apps.tenants.permissions import HasActiveSubscription, HasStoreMembership


class CourierConfigSerializer(serializers.ModelSerializer):
    credentials = serializers.DictField(write_only=True, required=False)
    has_credentials = serializers.SerializerMethodField()

    class Meta:
        model = CourierConfig
        fields = [
            "id",
            "provider",
            "credentials",
            "has_credentials",
            "settings",
            "is_enabled",
            "is_default",
            "auto_book_on_confirm",
            "updated_at",
        ]

    def get_has_credentials(self, obj):
        return bool(obj.encrypted_credentials)


class CourierConfigListUpsertView(APIView):
    """List or configure any supported courier provider (Shiprocket, Delhivery, DTDC)."""

    permission_classes = [HasStoreMembership]

    def get(self, request):
        configs = CourierConfig.objects.filter(store=request.merchant_store)
        existing = {c.provider: CourierConfigSerializer(c).data for c in configs}
        result = []
        for slug in COURIER_PROVIDERS:
            result.append(
                existing.get(
                    slug,
                    {
                        "provider": slug,
                        "has_credentials": False,
                        "settings": {},
                        "is_enabled": False,
                        "is_default": False,
                        "auto_book_on_confirm": False,
                    },
                )
            )
        return Response(result)

    def put(self, request):
        provider = (request.data.get("provider") or "").lower()
        if provider not in COURIER_PROVIDERS:
            return Response(
                {"detail": f"Unsupported provider. Choose from: {', '.join(COURIER_PROVIDERS)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cfg, _ = CourierConfig.objects.get_or_create(store=request.merchant_store, provider=provider)
        serializer = CourierConfigSerializer(cfg, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        creds = serializer.validated_data.pop("credentials", None)
        for attr, val in serializer.validated_data.items():
            setattr(cfg, attr, val)
        if creds:
            cfg.set_credentials(creds)
        cfg.save()

        if cfg.is_default:
            CourierConfig.objects.filter(store=request.merchant_store).exclude(pk=cfg.pk).update(is_default=False)

        return Response(CourierConfigSerializer(cfg).data)


class BookCourierShipmentView(APIView):
    """Auto-generate tracking AWB via merchant's chosen or default courier provider."""

    permission_classes = [HasStoreMembership, HasActiveSubscription]

    def post(self, request):
        order_ids = request.data.get("order_ids") or []
        provider = (request.data.get("provider") or "").lower()
        if provider and provider not in COURIER_PROVIDERS:
            return Response({"detail": f"Unsupported courier provider: {provider}"}, status=status.HTTP_400_BAD_REQUEST)
        if not isinstance(order_ids, list) or not order_ids:
            return Response({"detail": "Provide a non-empty list of order_ids."}, status=status.HTTP_400_BAD_REQUEST)

        orders = Order.objects.filter(store=request.merchant_store, id__in=order_ids)
        results = []
        for order in orders:
            book_shipment_task.delay(order.id, provider)
            order.refresh_from_db()
            results.append(OrderSerializer(order).data)

        return Response({"booked_count": len(results), "orders": results})
