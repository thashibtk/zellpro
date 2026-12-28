from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer
from apps.shipping.models import CourierConfig
from apps.shipping.services.factory import COURIER_PROVIDERS, get_courier_provider
from apps.shipping.tasks import book_shipment_for_order
from apps.tenants.permissions import HasActiveSubscription, HasStoreMembership


class CourierConfigSerializer(serializers.ModelSerializer):
    credentials = serializers.DictField(write_only=True, required=False)
    has_credentials = serializers.SerializerMethodField()
    mode = serializers.SerializerMethodField()

    class Meta:
        model = CourierConfig
        fields = [
            "id",
            "provider",
            "credentials",
            "has_credentials",
            "mode",
            "settings",
            "is_enabled",
            "is_default",
            "auto_book_on_confirm",
            "updated_at",
        ]

    def get_has_credentials(self, obj):
        return bool(obj.encrypted_credentials)

    def get_mode(self, obj):
        """'live' = real bookings with the courier; 'test' = fake AWBs (no or incomplete credentials)."""
        adapter = get_courier_provider(obj.provider, obj.get_credentials(), obj.settings)
        return "test" if adapter.sandbox else "live"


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
                        "mode": "test",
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
    """Book courier AWBs right away and report the real result for every order."""

    permission_classes = [HasStoreMembership, HasActiveSubscription]

    def post(self, request):
        order_ids = request.data.get("order_ids") or []
        provider = (request.data.get("provider") or "").lower()
        if provider and provider not in COURIER_PROVIDERS:
            return Response({"detail": f"Unsupported courier provider: {provider}"}, status=status.HTTP_400_BAD_REQUEST)
        if not isinstance(order_ids, list) or not order_ids:
            return Response({"detail": "Provide a non-empty list of order_ids."}, status=status.HTTP_400_BAD_REQUEST)

        orders_by_id = {o.id: o for o in Order.objects.filter(store=request.merchant_store, id__in=order_ids)}
        found_ids = set(orders_by_id)
        results = []
        # Book in the order the merchant selected them.
        for oid in order_ids:
            try:
                order = orders_by_id.get(int(oid))
            except (TypeError, ValueError):
                order = None
            if not order:
                results.append({"order_id": oid, "status": "failed", "error": "Order not found in this store."})
                continue
            res = book_shipment_for_order(order.id, provider)
            res["order_number"] = order.order_number
            results.append(res)

        booked = [r for r in results if r["status"] == "booked"]
        already = [r for r in results if r["status"] == "already_booked"]
        failed = [r for r in results if r["status"] not in ("booked", "already_booked")]

        refreshed = Order.objects.filter(store=request.merchant_store, id__in=found_ids)
        payload = {
            "booked_count": len(booked),
            "already_booked_count": len(already),
            "failed_count": len(failed),
            "test_mode": any(r.get("test_mode") for r in booked),
            "results": results,
            "orders": OrderSerializer(refreshed, many=True).data,
        }
        if failed and not booked and not already:
            # Nothing worked: return an error so the dashboard shows the courier's reason.
            first = failed[0]
            label = first.get("order_number") or first.get("order_id")
            extra = f" (+{len(failed) - 1} more failed)" if len(failed) > 1 else ""
            payload["detail"] = f"Booking failed for {label}: {first.get('error', 'Unknown error')}{extra}"
            return Response(payload, status=status.HTTP_502_BAD_GATEWAY)
        return Response(payload)
