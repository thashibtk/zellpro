import logging
from celery import shared_task
from apps.notifications.tasks import send_whatsapp_event_task
from apps.orders.models import Order
from apps.shipping.models import CourierConfig, Shipment
from apps.shipping.services.base import CourierError, describe_courier_error
from apps.shipping.services.factory import get_courier_provider

logger = logging.getLogger(__name__)


def book_shipment_for_order(order_id: int, provider_slug: str = "") -> dict:
    """Book a courier shipment for one order.

    Never raises: returns {"status": "booked" | "already_booked" | "failed" | "order_not_found", ...}
    with a readable "error" message on failure, so callers can show it to the merchant.
    """
    order = Order.objects.select_related("store").prefetch_related("items").filter(pk=order_id).first()
    if not order:
        return {"status": "order_not_found", "order_id": order_id, "error": "Order not found."}
    if order.payment_method == Order.PAYMENT_PREPAID and order.payment_status not in (
        "paid", "partially_refunded"
    ):
        return {
            "status": "failed",
            "order_id": order.id,
            "provider": provider_slug,
            "error": "Payment has not been received for this online order yet.",
        }
    if hasattr(order, "shipment"):
        return {
            "status": "already_booked",
            "order_id": order.id,
            "provider": order.shipment.provider,
            "awb": order.shipment.awb_number,
        }

    cfg = None
    if provider_slug:
        cfg = CourierConfig.objects.filter(store=order.store, provider=provider_slug).first()
    if not cfg:
        cfg = (
            CourierConfig.objects.filter(store=order.store, is_enabled=True, is_default=True).first()
            or CourierConfig.objects.filter(store=order.store, is_enabled=True).first()
        )

    chosen_provider = provider_slug or (cfg.provider if cfg else "shiprocket")
    display_name = chosen_provider.title()
    try:
        adapter = get_courier_provider(
            chosen_provider,
            credentials=cfg.get_credentials() if cfg else {},
            config_settings=cfg.settings if cfg else {},
        )
        display_name = adapter.display_name or display_name
        res = adapter.book_consignment(order)
        if not res.get("awb_number"):
            raise CourierError(f"{display_name} did not return a tracking (AWB) number.")
    except Exception as exc:  # noqa: BLE001 - every failure must be reported, not swallowed
        message = describe_courier_error(exc, display_name)
        logger.warning(
            "Courier booking failed for order %s (%s, store %s): %s",
            order.order_number, chosen_provider, order.store.slug, message, exc_info=True,
        )
        return {"status": "failed", "order_id": order.id, "provider": chosen_provider, "error": message}

    shipment = Shipment.objects.create(
        order=order,
        provider=chosen_provider,
        courier_name=res.get("courier_name", display_name),
        awb_number=res["awb_number"],
        label_url=res.get("label_url", ""),
        status=res.get("status", "booked"),
        tracking_history=res.get("tracking_history", []),
        raw_response=res.get("raw", {}),
    )
    order.status = Order.STATUS_SHIPPED
    order.save(update_fields=["status", "updated_at"])

    send_whatsapp_event_task.delay(order.id, "order_shipped")
    return {
        "status": "booked",
        "order_id": order.id,
        "provider": chosen_provider,
        "awb": shipment.awb_number,
        "test_mode": bool(getattr(adapter, "sandbox", False)),
    }


@shared_task
def book_shipment_task(order_id: int, provider_slug: str = ""):
    """Background wrapper (used for auto-booking at checkout). Failures are logged, not raised."""
    return book_shipment_for_order(order_id, provider_slug)


@shared_task
def sync_active_shipments_task():
    active = Shipment.objects.select_related("order", "order__store").exclude(status__in=["delivered", "rto"])[:100]
    updated = 0
    failed = 0
    for shipment in active:
        cfg = CourierConfig.objects.filter(store=shipment.order.store, provider=shipment.provider).first()
        try:
            adapter = get_courier_provider(
                shipment.provider,
                credentials=cfg.get_credentials() if cfg else {},
                config_settings=cfg.settings if cfg else {},
            )
            res = adapter.fetch_tracking(shipment.awb_number)
            old_status = shipment.status
            shipment.status = res["status"]
            if res["events"]:
                shipment.tracking_history = res["events"]
            shipment.save(update_fields=["status", "tracking_history", "updated_at"])
            updated += 1

            if res["status"] != old_status:
                order = shipment.order
                if res["status"] == "out_for_delivery":
                    order.status = Order.STATUS_OUT_FOR_DELIVERY
                    order.save(update_fields=["status", "updated_at"])
                    send_whatsapp_event_task.delay(order.id, "out_for_delivery")
                elif res["status"] == "delivered":
                    order.status = Order.STATUS_DELIVERED
                    order.save(update_fields=["status", "updated_at"])
                    send_whatsapp_event_task.delay(order.id, "order_delivered")
        except Exception as exc:  # noqa: BLE001 - one bad shipment must not stop the others
            failed += 1
            logger.warning(
                "Tracking sync failed for %s AWB %s (order %s): %s",
                shipment.provider, shipment.awb_number, shipment.order.order_number,
                describe_courier_error(exc, shipment.provider.title()), exc_info=True,
            )
            continue
    return {"synced": updated, "failed": failed}
