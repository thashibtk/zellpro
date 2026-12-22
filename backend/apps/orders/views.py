from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.notifications.tasks import send_whatsapp_event_task
from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer, PublicCheckoutSerializer
from apps.shipping.models import CourierConfig
from apps.shipping.tasks import book_shipment_task
from apps.tenants.middleware import resolve_store_from_host_or_slug
from apps.tenants.permissions import HasActiveSubscription, HasStoreMembership
from apps.tenants.serializers import StoreSerializer


class MerchantOrderListView(APIView):
    permission_classes = [HasStoreMembership]

    def get(self, request):
        status_filter = request.GET.get("status")
        qs = (
            Order.objects.filter(store=request.merchant_store)
            .prefetch_related("items__product__images")
            .select_related("shipment")
        )
        if status_filter:
            qs = qs.filter(status=status_filter)
        return Response(OrderSerializer(qs[:200], many=True, context={"request": request}).data)


class MerchantOrderDetailView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription]

    def _get_order(self, request, pk):
        return (
            Order.objects.filter(store=request.merchant_store, pk=pk)
            .prefetch_related("items__product__images")
            .select_related("shipment")
            .first()
        )

    def get(self, request, pk):
        order = self._get_order(request, pk)
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(OrderSerializer(order, context={"request": request}).data)

    def patch(self, request, pk):
        from apps.shipping.models import Shipment

        order = self._get_order(request, pk)
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        allowed_statuses = {choice[0] for choice in Order.STATUS_CHOICES}
        new_status = request.data.get("status")
        if new_status and new_status in allowed_statuses:
            order.status = new_status
        if "cod_verified" in request.data:
            order.cod_verified = bool(request.data["cod_verified"])
        if request.data.get("payment_status") in ("pending", "paid", "cod_pending"):
            order.payment_status = request.data["payment_status"]
        order.save()

        # Optional manual courier / tracking ID update
        courier_name = request.data.get("courier_name")
        courier_provider = request.data.get("courier_provider")
        awb_number = request.data.get("awb_number")
        if courier_name is not None or awb_number is not None or courier_provider is not None:
            shipment = getattr(order, "shipment", None)
            if not shipment:
                shipment = Shipment.objects.create(
                    order=order,
                    provider=(courier_provider or "custom").lower(),
                    courier_name=courier_name or (courier_provider or "Custom").title(),
                    awb_number=awb_number or "",
                    status="booked",
                )
            else:
                if courier_provider is not None:
                    shipment.provider = str(courier_provider).lower()
                if courier_name is not None:
                    shipment.courier_name = str(courier_name)
                if awb_number is not None:
                    shipment.awb_number = str(awb_number)
                shipment.save()

        if new_status in (Order.STATUS_SHIPPED, Order.STATUS_OUT_FOR_DELIVERY, Order.STATUS_DELIVERED):
            event_map = {
                Order.STATUS_SHIPPED: "order_shipped",
                Order.STATUS_OUT_FOR_DELIVERY: "out_for_delivery",
                Order.STATUS_DELIVERED: "order_delivered",
            }
            send_whatsapp_event_task.delay(order.id, event_map[new_status])

        order.refresh_from_db()
        return Response(OrderSerializer(order, context={"request": request}).data)


class MerchantOrderBulkPrintView(APIView):
    """Returns zero-storage JSON payload for Next.js browser bulk printing (labels & GST invoices)."""

    permission_classes = [HasStoreMembership]

    def get(self, request):
        raw_ids = request.GET.get("ids", "")
        id_list = [int(i) for i in raw_ids.split(",") if i.strip().isdigit()]
        qs = Order.objects.filter(store=request.merchant_store).prefetch_related("items").select_related("shipment")
        if id_list:
            qs = qs.filter(id__in=id_list)
        else:
            qs = qs[:50]

        return Response({
            "store": StoreSerializer(request.merchant_store, context={"request": request}).data,
            "orders": OrderSerializer(qs, many=True).data,
        })


class PublicStorefrontCheckoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        store = (
            resolve_store_from_host_or_slug(
                host=request.data.get("host", "") or request.headers.get("X-Store-Host", ""),
                slug=request.data.get("store_slug", "") or request.GET.get("slug", ""),
            )
            or getattr(request, "tenant", None)
        )
        if not store:
            return Response({"detail": "Store not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = PublicCheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.create_order_for_store(store)

        # Trigger async WhatsApp confirmation & optional default courier auto-AWB
        send_whatsapp_event_task.delay(order.id, "order_confirmed")
        auto_courier = (
            CourierConfig.objects.filter(
                store=store, is_enabled=True, is_default=True, auto_book_on_confirm=True
            ).first()
            or CourierConfig.objects.filter(
                store=store, is_enabled=True, auto_book_on_confirm=True
            ).first()
        )
        if auto_courier:
            book_shipment_task.delay(order.id, auto_courier.provider)

        order.refresh_from_db()
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class PublicOrderTrackView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        query = (request.GET.get("q") or "").strip()
        if not query:
            return Response({"detail": "Provide order_number or awb_number in ?q="}, status=status.HTTP_400_BAD_REQUEST)

        store = (
            resolve_store_from_host_or_slug(
                host=request.GET.get("host", "") or request.headers.get("X-Store-Host", ""),
                slug=request.GET.get("slug", ""),
            )
            or getattr(request, "tenant", None)
        )
        qs = Order.objects.prefetch_related("items").select_related("shipment")
        if store:
            qs = qs.filter(store=store)

        order = qs.filter(order_number__iexact=query).first() or qs.filter(shipment__awb_number__iexact=query).first()
        if not order:
            return Response({"detail": "Order or AWB not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(OrderSerializer(order).data)
