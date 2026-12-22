from celery import shared_task
from apps.notifications.models import NotificationLog, WhatsAppConfig
from apps.notifications.services.whatsapp import WhatsAppCloudClient
from apps.orders.models import Order


@shared_task
def send_whatsapp_event_task(order_id: int, event: str):
    order = Order.objects.select_related("store", "shipment").filter(pk=order_id).first()
    if not order:
        return {"status": "order_not_found"}

    store = order.store
    sub = getattr(store, "subscription", None)
    if sub and not sub.plan.whatsapp_enabled:
        return {"status": "plan_disabled"}

    wa = WhatsAppConfig.objects.filter(store=store, is_enabled=True).first()
    if not wa or not wa.phone_number_id or not wa.get_access_token():
        NotificationLog.objects.create(
            store=store,
            order=order,
            recipient_phone=order.customer_phone,
            event=event,
            status="skipped",
            error_message="Merchant WhatsApp Business credentials are not configured or disabled.",
        )
        return {"status": "skipped"}

    template_name = (wa.templates or {}).get(event) or event
    awb = order.shipment.awb_number if hasattr(order, "shipment") and order.shipment else "Pending"

    param_map = {
        "order_confirmed": [order.customer_name, order.order_number, f"₹{order.total_amount}", order.payment_method],
        "cod_verification": [order.customer_name, order.order_number, f"₹{order.total_amount}"],
        "order_shipped": [order.customer_name, order.order_number, awb],
        "out_for_delivery": [order.customer_name, order.order_number, awb],
        "order_delivered": [order.customer_name, order.order_number],
    }
    params = param_map.get(event, [order.customer_name, order.order_number])

    client = WhatsAppCloudClient(wa.phone_number_id, wa.get_access_token())
    try:
        res = client.send_template_message(order.customer_phone, template_name, params)
        NotificationLog.objects.create(
            store=store,
            order=order,
            recipient_phone=order.customer_phone,
            event=event,
            template_name=template_name,
            status="sent",
            provider_message_id=res.get("message_id", ""),
        )
        return {"status": "sent", "message_id": res.get("message_id", "")}
    except Exception as exc:
        NotificationLog.objects.create(
            store=store,
            order=order,
            recipient_phone=order.customer_phone,
            event=event,
            template_name=template_name,
            status="failed",
            error_message=str(exc),
        )
        return {"status": "failed", "error": str(exc)}
