"""Checkout payment logic shared by the storefront, merchant dashboard and webhooks."""
import logging
import re
from datetime import timedelta
from decimal import Decimal
from urllib.parse import quote

from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from apps.catalog.models import Product, ProductVariant
from apps.orders.models import Order
from apps.payments.models import Payment, PaymentMethodConfig, Refund
from apps.payments.services.base import PaymentGatewayError, describe_gateway_error
from apps.payments.services.cashfree import CashfreeGateway
from apps.payments.services.razorpay import RazorpayGateway

logger = logging.getLogger(__name__)

GATEWAYS = {"razorpay": RazorpayGateway, "cashfree": CashfreeGateway}
OPTION_COD = "cod"
ALL_OPTIONS = (OPTION_COD, "razorpay", "cashfree", "upi_manual")
UNPAID_ORDER_TTL = timedelta(hours=2)
UPI_ID_RE = re.compile(r"^[A-Za-z0-9.\-_]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$")


def get_gateway(cfg: PaymentMethodConfig):
    cls = GATEWAYS.get(cfg.provider)
    if not cls:
        raise PaymentGatewayError(f"{cfg.provider} is not an online gateway.")
    return cls(credentials=cfg.get_credentials(), config_settings=cfg.settings)


def webhook_url(request, provider: str, store_slug: str) -> str:
    path = f"/api/v1/payments/webhooks/{provider}/{store_slug}/"
    base = getattr(settings, "PUBLIC_API_BASE_URL", "")
    return f"{base.rstrip('/')}{path}" if base else request.build_absolute_uri(path)


def _enabled_configs(store) -> dict[str, PaymentMethodConfig]:
    return {c.provider: c for c in PaymentMethodConfig.objects.filter(store=store, is_enabled=True)}


def is_option_usable(cfg: PaymentMethodConfig | None) -> bool:
    if not cfg or not cfg.is_enabled:
        return False
    if cfg.provider == PaymentMethodConfig.PROVIDER_UPI_MANUAL:
        return bool(UPI_ID_RE.match(str(cfg.settings.get("upi_id", ""))))
    return get_gateway(cfg).has_credentials()


def public_payment_methods(store) -> list[dict]:
    """What the storefront may offer. Never includes secrets."""
    methods = []
    if store.cod_enabled:
        methods.append({
            "code": OPTION_COD,
            "label": "Cash on Delivery",
            "description": "Pay when your order arrives",
            "extra_charge": str(store.cod_fee or Decimal("0.00")),
            "min_order_value": str(store.cod_min_order_value) if store.cod_min_order_value is not None else None,
            "max_order_value": str(store.cod_max_order_value) if store.cod_max_order_value is not None else None,
        })
    configs = _enabled_configs(store)
    labels = {
        "razorpay": ("Pay Online", "UPI, cards, netbanking & wallets via Razorpay"),
        "cashfree": ("Pay Online", "UPI, cards, netbanking & wallets via Cashfree"),
        "upi_manual": ("Pay via UPI", "Scan a QR or pay from any UPI app"),
    }
    for code in ("razorpay", "cashfree", "upi_manual"):
        cfg = configs.get(code)
        if not is_option_usable(cfg):
            continue
        entry = {
            "code": code,
            "label": labels[code][0],
            "description": labels[code][1],
            "extra_charge": str(cfg.extra_charge or Decimal("0.00")),
        }
        if code == "cashfree":
            entry["environment"] = get_gateway(cfg).environment
        methods.append(entry)
    return methods


def quote_payment_option(store, option: str, order_value: Decimal) -> tuple[Decimal, PaymentMethodConfig | None]:
    """Validate the customer's chosen option and return (extra charge, config)."""
    if option == OPTION_COD:
        if not store.cod_enabled:
            raise PaymentGatewayError("Cash on Delivery is not available for this store.")
        if store.cod_min_order_value is not None and order_value < store.cod_min_order_value:
            raise PaymentGatewayError(f"Cash on Delivery is available on orders of ₹{store.cod_min_order_value} or more.")
        if store.cod_max_order_value is not None and order_value > store.cod_max_order_value:
            raise PaymentGatewayError(f"Cash on Delivery is available on orders up to ₹{store.cod_max_order_value}. Please pay online.")
        return (store.cod_fee or Decimal("0.00")), None
    cfg = PaymentMethodConfig.objects.filter(store=store, provider=option).first()
    if not is_option_usable(cfg):
        raise PaymentGatewayError("This payment method is not available for this store.")
    return (cfg.extra_charge or Decimal("0.00")), cfg


def upi_checkout_payload(order: Order, cfg: PaymentMethodConfig) -> dict:
    import segno

    upi_id = cfg.settings.get("upi_id", "")
    payee = cfg.settings.get("payee_name") or order.store.name
    amount = f"{order.total_amount:.2f}"
    link = (
        f"upi://pay?pa={quote(upi_id, safe='@.-_')}&pn={quote(payee)}&am={amount}&cu=INR"
        f"&tn={quote('Order ' + order.order_number)}"
    )
    return {
        "upi_id": upi_id,
        "payee_name": payee,
        "amount": amount,
        "upi_link": link,
        "qr_svg": segno.make(link, error="m").svg_data_uri(scale=6, border=2),
    }


def start_payment(order: Order, cfg: PaymentMethodConfig, *, request=None, return_url: str = "") -> dict:
    """Create a Payment attempt and return what the browser needs to collect the money."""
    payment = Payment.objects.create(order=order, provider=cfg.provider, amount=order.total_amount)
    if cfg.provider == PaymentMethodConfig.PROVIDER_UPI_MANUAL:
        return {"provider": "upi_manual", **upi_checkout_payload(order, cfg)}

    gateway = get_gateway(cfg)
    payment.test_mode = gateway.test_mode
    try:
        notify = webhook_url(request, cfg.provider, order.store.slug) if request else ""
        res = gateway.create_payment(order, payment, return_url=return_url, notify_url=notify)
    except Exception as exc:  # noqa: BLE001
        message = describe_gateway_error(exc, gateway.display_name)
        payment.status = Payment.STATUS_FAILED
        payment.error = message
        payment.save()
        logger.warning("Payment start failed for %s: %s", order.order_number, message, exc_info=True)
        raise PaymentGatewayError(message) from exc
    payment.gateway_order_id = res["gateway_order_id"]
    payment.raw = res.get("raw", {})
    payment.save()
    return {
        "provider": cfg.provider,
        "test_mode": gateway.test_mode,
        "store_name": order.store.name,
        "order_number": order.order_number,
        "amount": str(order.total_amount),
        "customer": {"name": order.customer_name, "phone": order.customer_phone, "email": order.customer_email},
        **res["checkout"],
    }


# ---------- stock ----------

def _adjust_stock(order: Order, direction: int):
    """direction=+1 puts items back on the shelf, -1 takes them off (never below zero)."""
    for item in order.items.all():
        if item.variant_id:
            qs = ProductVariant.objects.filter(pk=item.variant_id)
        elif item.product_id:
            qs = Product.objects.filter(pk=item.product_id)
        else:
            continue
        if direction > 0:
            qs.update(stock_qty=F("stock_qty") + item.quantity)
        else:
            for obj in qs.select_for_update():
                obj.stock_qty = max(0, obj.stock_qty - item.quantity)
                obj.save(update_fields=["stock_qty"])


# ---------- order state changes ----------

def fulfil_confirmed_order(order: Order):
    """Run after an order becomes confirmed & payable: WhatsApp confirmation + optional courier auto-book."""
    from apps.notifications.tasks import send_whatsapp_event_task
    from apps.shipping.models import CourierConfig
    from apps.shipping.tasks import book_shipment_task

    send_whatsapp_event_task.delay(order.id, "order_confirmed")
    auto_courier = (
        CourierConfig.objects.filter(store=order.store, is_enabled=True, is_default=True, auto_book_on_confirm=True).first()
        or CourierConfig.objects.filter(store=order.store, is_enabled=True, auto_book_on_confirm=True).first()
    )
    if auto_courier:
        book_shipment_task.delay(order.id, auto_courier.provider)


def mark_order_paid(order: Order, payment: Payment, *, gateway_payment_id: str = "", raw: dict | None = None) -> bool:
    """Idempotently record a successful payment. Returns True if this call changed anything."""
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order.pk)
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        if payment.status == Payment.STATUS_PAID and order.payment_status in (
            Order.PAY_PAID, Order.PAY_PARTIALLY_REFUNDED, Order.PAY_REFUNDED
        ):
            return False
        payment.status = Payment.STATUS_PAID
        payment.error = ""
        if gateway_payment_id:
            payment.gateway_payment_id = gateway_payment_id
        if raw:
            payment.raw = raw
        payment.save()

        was_expired = order.status == Order.STATUS_CANCELLED and order.payment_status == Order.PAY_FAILED
        if was_expired:
            # Paid after we released the stock: take it again and flag for the merchant.
            _adjust_stock(order, -1)
            order.notes = (order.notes + "\n" if order.notes else "") + (
                "Payment arrived after the order had expired; it was re-confirmed automatically. Please check stock."
            )
        # A seller-cancelled order stays cancelled (they can refund it); only pending or
        # system-expired orders are confirmed by the payment.
        newly_confirmed = order.status == Order.STATUS_PENDING or was_expired
        order.payment_status = Order.PAY_PAID
        if newly_confirmed:
            order.status = Order.STATUS_CONFIRMED
        order.save()
    if newly_confirmed:
        fulfil_confirmed_order(order)
    return True


def mark_payment_failed(order: Order, payment: Payment, error: str = "", *, release_order: bool = False):
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order.pk)
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        if payment.status == Payment.STATUS_PAID:
            return
        payment.status = Payment.STATUS_FAILED
        payment.error = (error or "")[:400]
        payment.save()
        if release_order and order.status == Order.STATUS_PENDING and order.payment_status != Order.PAY_PAID:
            order.status = Order.STATUS_CANCELLED
            order.payment_status = Order.PAY_FAILED
            order.save(update_fields=["status", "payment_status", "updated_at"])
            _adjust_stock(order, +1)


def sync_payment(payment: Payment) -> str:
    """Ask the gateway for the payment's real status and apply it. Returns the payment status."""
    cfg = PaymentMethodConfig.objects.filter(store=payment.order.store, provider=payment.provider).first()
    if not cfg or not payment.gateway_order_id:
        return payment.status
    res = get_gateway(cfg).fetch_status(payment)
    if res["status"] == "paid":
        mark_order_paid(payment.order, payment, gateway_payment_id=res.get("gateway_payment_id", ""), raw=res.get("raw"))
    elif res["status"] == "failed":
        mark_payment_failed(payment.order, payment, res.get("error", "Payment failed"))
    payment.refresh_from_db()
    return payment.status


def expire_unpaid_orders(now=None) -> int:
    """Cancel online/UPI orders that were never paid, and put their stock back."""
    cutoff = (now or timezone.now()) - UNPAID_ORDER_TTL
    stale = Order.objects.filter(
        status=Order.STATUS_PENDING, payment_status=Order.PAY_AWAITING, created_at__lt=cutoff
    ).exclude(payment_gateway="")
    count = 0
    for order in stale:
        payment = order.payments.order_by("-created_at").first()
        if payment and payment.provider in GATEWAYS:
            try:
                if sync_payment(payment) == Payment.STATUS_PAID:
                    continue  # it was paid after all
            except Exception:  # noqa: BLE001
                logger.warning("Could not re-check payment for %s before expiring", order.order_number, exc_info=True)
        if payment:
            mark_payment_failed(order, payment, "Not paid within 2 hours", release_order=True)
        else:
            with transaction.atomic():
                Order.objects.filter(pk=order.pk).update(status=Order.STATUS_CANCELLED, payment_status=Order.PAY_FAILED)
                _adjust_stock(order, +1)
        count += 1
    return count


# ---------- UPI & Notify ----------

def submit_upi_reference(order: Order, utr: str) -> Payment:
    payment = order.payments.filter(provider="upi_manual").order_by("-created_at").first()
    if not payment:
        payment = Payment.objects.create(order=order, provider="upi_manual", amount=order.total_amount)
    payment.utr = utr
    payment.status = Payment.STATUS_SUBMITTED
    payment.save()
    order.payment_status = Order.PAY_VERIFYING
    order.save(update_fields=["payment_status", "updated_at"])
    return payment


def review_upi_payment(order: Order, approve: bool, note: str = "") -> None:
    payment = order.payments.filter(provider="upi_manual").order_by("-created_at").first()
    if not payment:
        payment = Payment.objects.create(order=order, provider="upi_manual", amount=order.total_amount)
    if approve:
        mark_order_paid(order, payment)
    else:
        mark_payment_failed(order, payment, note or "Rejected by seller: payment not received", release_order=True)


# ---------- refunds ----------

def refundable_amount(order: Order) -> Decimal:
    if order.payment_status not in (Order.PAY_PAID, Order.PAY_PARTIALLY_REFUNDED):
        return Decimal("0.00")
    return max(Decimal("0.00"), order.total_amount - order.amount_refunded)


def _apply_refund_totals(order: Order):
    total = sum((r.amount for r in order.refunds.exclude(status=Refund.STATUS_FAILED)), Decimal("0.00"))
    order.amount_refunded = total
    if total <= 0:
        order.payment_status = Order.PAY_PAID
    elif total >= order.total_amount:
        order.payment_status = Order.PAY_REFUNDED
    else:
        order.payment_status = Order.PAY_PARTIALLY_REFUNDED
    order.save(update_fields=["amount_refunded", "payment_status", "updated_at"])


def create_refund(order: Order, amount: Decimal, reason: str = "", user=None) -> Refund:
    """Refund through the seller's gateway (Razorpay/Cashfree) or record a manual refund (COD/UPI)."""
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order.pk)
        available = refundable_amount(order)
        if available <= 0:
            raise PaymentGatewayError("Only paid orders can be refunded.")
        if amount <= 0 or amount > available:
            raise PaymentGatewayError(f"Refund amount must be between ₹0.01 and ₹{available}.")
        payment = order.payments.filter(status=Payment.STATUS_PAID).order_by("-created_at").first()
        via_gateway = bool(payment and payment.provider in GATEWAYS)
        refund = Refund.objects.create(
            order=order,
            payment=payment,
            provider=payment.provider if via_gateway else "manual",
            amount=amount,
            reason=reason[:255],
            status=Refund.STATUS_PENDING if via_gateway else Refund.STATUS_PROCESSED,
            created_by=(getattr(user, "email", "") or getattr(user, "username", ""))[:150] if user else "",
        )
        _apply_refund_totals(order)

    if not via_gateway:
        return refund

    cfg = PaymentMethodConfig.objects.filter(store=order.store, provider=payment.provider).first()
    if not cfg:
        refund.status = Refund.STATUS_FAILED
        refund.error = f"{payment.provider.title()} is no longer connected."
        refund.save()
        _apply_refund_totals(order)
        raise PaymentGatewayError(refund.error)
    gateway = get_gateway(cfg)
    try:
        res = gateway.refund(payment, amount, f"zr-{refund.id}", reason)
    except Exception as exc:  # noqa: BLE001
        refund.status = Refund.STATUS_FAILED
        refund.error = describe_gateway_error(exc, gateway.display_name)
        refund.save()
        _apply_refund_totals(order)
        logger.warning("Refund failed for %s: %s", order.order_number, refund.error, exc_info=True)
        raise PaymentGatewayError(refund.error) from exc
    refund.gateway_refund_id = res.get("gateway_refund_id", "")
    refund.status = res.get("status", Refund.STATUS_PENDING)
    refund.raw = res.get("raw", {})
    refund.save()
    if refund.status == Refund.STATUS_FAILED:
        _apply_refund_totals(order)
    return refund


def update_refund_status(refund: Refund, status: str, raw: dict | None = None):
    if status not in (Refund.STATUS_PENDING, Refund.STATUS_PROCESSED, Refund.STATUS_FAILED) or refund.status == status:
        return
    refund.status = status
    if raw:
        refund.raw = raw
    refund.save()
    _apply_refund_totals(refund.order)
