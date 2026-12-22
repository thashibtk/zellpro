from celery import shared_task
from apps.notifications.tasks import send_whatsapp_event_task
from apps.orders.models import Order
from apps.shipping.models import CourierConfig, Shipment
from apps.shipping.services.factory import get_courier_provider


@shared_task
def book_shipment_task(order_id: int, provider_slug: str = ""):
    order = Order.objects.select_related("store").prefetch_related("items").filter(pk=order_id).first()
    if not order:
        return {"status": "order_not_found"}
    if hasattr(order, "shipment"):
        return {"status": "already_booked", "awb": order.shipment.awb_number}

    cfg = None
    if provider_slug:
        cfg = CourierConfig.objects.filter(store=order.store, provider=provider_slug).first()
    if not cfg:
        cfg = (
            CourierConfig.objects.filter(store=order.store, is_enabled=True, is_default=True).first()
            or CourierConfig.objects.filter(store=order.store, is_enabled=True).first()
        )

    chosen_provider = provider_slug or (cfg.provider if cfg else "shiprocket")
    adapter = get_courier_provider(
        chosen_provider,
        credentials=cfg.get_credentials() if cfg else {},
        config_settings=cfg.settings if cfg else {},
    )
    res = adapter.book_consignment(order)
    shipment = Shipment.objects.create(
        order=order,
        provider=chosen_provider,
        courier_name=res.get("courier_name", chosen_provider.title()),
        awb_number=res["awb_number"],
        label_url=res.get("label_url", ""),
        status=res["status"],
        tracking_history=res["tracking_history"],
        raw_response=res["raw"],
    )
    order.status = Order.STATUS_SHIPPED
    order.save(update_fields=["status", "updated_at"])

    send_whatsapp_event_task.delay(order.id, "order_shipped")
    return {"status": "booked", "provider": chosen_provider, "awb": shipment.awb_number}


@shared_task
def sync_active_shipments_task():
    active = Shipment.objects.select_related("order", "order__store").exclude(status__in=["delivered", "rto"])[:100]
    updated = 0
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
        except Exception:
            continue
    return {"synced": updated}
