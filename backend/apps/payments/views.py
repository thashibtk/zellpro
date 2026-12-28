import json
import logging
import re
from decimal import Decimal, InvalidOperation

from rest_framework import status
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from apps.orders.serializers import OrderSerializer
from apps.payments import logic
from apps.payments.models import Payment, PaymentMethodConfig, Refund
from apps.payments.services.base import PaymentGatewayError, describe_gateway_error
from apps.tenants.middleware import resolve_store_from_host_or_slug
from apps.tenants.models import Store, StoreMember
from apps.tenants.permissions import HasActiveSubscription, HasStoreMembership

logger = logging.getLogger(__name__)
PROVIDERS = ("cod", "razorpay", "cashfree", "upi_manual")


class IsOwnerOrManager(BasePermission):
    """Money settings and refunds are limited to the store owner and managers (not packers)."""

    message = "Only the store owner or a manager can change payments or issue refunds."

    def has_permission(self, request, view):
        store = getattr(request, "merchant_store", None)
        if not store:
            return False
        return StoreMember.objects.filter(
            store=store, user=request.user, role__in=[StoreMember.ROLE_OWNER, StoreMember.ROLE_MANAGER]
        ).exists()


def _money(value, field: str, allow_none: bool = False):
    if value in (None, "") and allow_none:
        return None
    try:
        amount = Decimal(str(value if value not in (None, "") else "0")).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError):
        raise PaymentGatewayError(f"{field} must be a number.")
    if amount < 0:
        raise PaymentGatewayError(f"{field} cannot be negative.")
    return amount


def _mask(value: str) -> str:
    value = value or ""
    return f"••••{value[-4:]}" if len(value) > 4 else ("••••" if value else "")


def methods_payload(request, store: Store) -> dict:
    configs = {c.provider: c for c in PaymentMethodConfig.objects.filter(store=store)}

    def online(provider):
        cfg = configs.get(provider)
        creds = cfg.get_credentials() if cfg else {}
        settings = cfg.settings if cfg else {}
        gateway = logic.GATEWAYS[provider](credentials=creds, config_settings=settings)
        base = {
            "provider": provider,
            "is_enabled": bool(cfg and cfg.is_enabled),
            "extra_charge": str(cfg.extra_charge if cfg else Decimal("0.00")),
            "has_credentials": gateway.has_credentials(),
            "mode": ("test" if gateway.test_mode else "live") if gateway.has_credentials() else None,
            "webhook_url": logic.webhook_url(request, provider, store.slug),
        }
        if provider == "razorpay":
            base.update({"key_id": creds.get("key_id", ""), "has_webhook_secret": bool(creds.get("webhook_secret"))})
        else:
            base.update({"app_id_hint": _mask(creds.get("app_id", "")), "environment": gateway.environment})
        return base

    upi = configs.get("upi_manual")
    return {
        "cod": {
            "provider": "cod",
            "is_enabled": store.cod_enabled,
            "extra_charge": str(store.cod_fee or Decimal("0.00")),
            "min_order_value": str(store.cod_min_order_value) if store.cod_min_order_value is not None else "",
            "max_order_value": str(store.cod_max_order_value) if store.cod_max_order_value is not None else "",
        },
        "razorpay": online("razorpay"),
        "cashfree": online("cashfree"),
        "upi_manual": {
            "provider": "upi_manual",
            "is_enabled": bool(upi and upi.is_enabled),
            "extra_charge": str(upi.extra_charge if upi else Decimal("0.00")),
            "upi_id": (upi.settings.get("upi_id", "") if upi else ""),
            "payee_name": (upi.settings.get("payee_name", "") if upi else ""),
        },
    }


class PaymentMethodsView(APIView):
    permission_classes = [HasStoreMembership]

    def get(self, request):
        return Response(methods_payload(request, request.merchant_store))


class PaymentMethodUpdateView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription, IsOwnerOrManager]

    def put(self, request, provider):
        if provider not in PROVIDERS:
            return Response({"detail": f"Unknown payment method: {provider}"}, status=status.HTTP_404_NOT_FOUND)
        store = request.merchant_store
        data = request.data
        try:
            if provider == "cod":
                self._save_cod(store, data)
            else:
                self._save_method(store, provider, data)
        except PaymentGatewayError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(methods_payload(request, store))

    @staticmethod
    def _save_cod(store, data):
        if "is_enabled" in data:
            store.cod_enabled = bool(data["is_enabled"])
        if "extra_charge" in data:
            store.cod_fee = _money(data["extra_charge"], "COD extra charge")
        if "min_order_value" in data:
            store.cod_min_order_value = _money(data["min_order_value"], "Minimum order value", allow_none=True)
        if "max_order_value" in data:
            store.cod_max_order_value = _money(data["max_order_value"], "Maximum order value", allow_none=True)
        if (
            store.cod_min_order_value is not None
            and store.cod_max_order_value is not None
            and store.cod_min_order_value > store.cod_max_order_value
        ):
            raise PaymentGatewayError("Minimum order value cannot be more than the maximum.")
        store.save()

    @staticmethod
    def _save_method(store, provider, data):
        cfg, _ = PaymentMethodConfig.objects.get_or_create(store=store, provider=provider)
        if "extra_charge" in data:
            cfg.extra_charge = _money(data["extra_charge"], "Extra charge")

        if provider == "upi_manual":
            settings = dict(cfg.settings)
            if "upi_id" in data:
                settings["upi_id"] = str(data["upi_id"] or "").strip()
            if "payee_name" in data:
                settings["payee_name"] = str(data["payee_name"] or "").strip()[:60]
            if settings.get("upi_id") and not logic.UPI_ID_RE.match(settings["upi_id"]):
                raise PaymentGatewayError("Enter a valid UPI ID, for example yourshop@okaxis.")
            cfg.settings = settings
            enable = bool(data.get("is_enabled", cfg.is_enabled))
            if enable and not settings.get("upi_id"):
                raise PaymentGatewayError("Add your UPI ID before turning on UPI payments.")
            cfg.is_enabled = enable
            cfg.save()
            return

        # Online gateways: merge new secrets with saved ones (blank = keep the saved value).
        keys = ("key_id", "key_secret", "webhook_secret") if provider == "razorpay" else ("app_id", "secret_key")
        creds = cfg.get_credentials()
        changed = False
        for k in keys:
            val = str(data.get(k) or "").strip()
            if val and val != creds.get(k):
                creds[k] = val
                changed = True
        settings = dict(cfg.settings)
        if provider == "cashfree" and data.get("environment") in ("sandbox", "production"):
            if settings.get("environment") != data["environment"]:
                settings["environment"] = data["environment"]
                changed = True
        settings.setdefault("environment", "sandbox") if provider == "cashfree" else None

        gateway = logic.GATEWAYS[provider](credentials=creds, config_settings=settings)
        main_keys_changed = changed and any(str(data.get(k) or "").strip() for k in keys[:2])
        if gateway.has_credentials() and (main_keys_changed or (provider == "cashfree" and changed)):
            try:
                gateway.check_credentials()
            except Exception as exc:  # noqa: BLE001
                raise PaymentGatewayError(describe_gateway_error(exc, gateway.display_name))
        enable = bool(data.get("is_enabled", cfg.is_enabled))
        if enable and not gateway.has_credentials():
            raise PaymentGatewayError(f"Add your {gateway.display_name} API keys before turning it on.")
        cfg.set_credentials(creds)
        cfg.settings = settings
        cfg.is_enabled = enable
        cfg.save()


def _merchant_order(request, pk):
    return Order.objects.filter(store=request.merchant_store, pk=pk).first()


class OrderRefundView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription, IsOwnerOrManager]

    def post(self, request, pk):
        order = _merchant_order(request, pk)
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            amount = _money(request.data.get("amount"), "Refund amount")
            logic.create_refund(order, amount, str(request.data.get("reason") or ""), request.user)
        except PaymentGatewayError as exc:
            order.refresh_from_db()
            return Response(
                {"detail": str(exc), "order": OrderSerializer(order, context={"request": request}).data},
                status=status.HTTP_400_BAD_REQUEST,
            )
        order.refresh_from_db()
        return Response(OrderSerializer(order, context={"request": request}).data)


class OrderUpiReviewView(APIView):
    permission_classes = [HasStoreMembership, HasActiveSubscription, IsOwnerOrManager]

    def post(self, request, pk):
        order = _merchant_order(request, pk)
        if not order or order.payment_gateway != "upi_manual":
            return Response({"detail": "UPI order not found."}, status=status.HTTP_404_NOT_FOUND)
        if order.payment_status not in (Order.PAY_AWAITING, Order.PAY_VERIFYING):
            return Response({"detail": "This UPI payment has already been reviewed."}, status=status.HTTP_400_BAD_REQUEST)
        logic.review_upi_payment(order, bool(request.data.get("approve")), str(request.data.get("note") or ""))
        order.refresh_from_db()
        return Response(OrderSerializer(order, context={"request": request}).data)


class OrderPaymentSyncView(APIView):
    """Re-check an online payment with the gateway (e.g. customer says they paid)."""

    permission_classes = [HasStoreMembership, HasActiveSubscription]

    def post(self, request, pk):
        order = _merchant_order(request, pk)
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        payment = order.payments.filter(provider__in=list(logic.GATEWAYS)).order_by("-created_at").first()
        if not payment:
            return Response({"detail": "No online payment to check for this order."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            logic.sync_payment(payment)
        except Exception as exc:  # noqa: BLE001
            return Response(
                {"detail": describe_gateway_error(exc, payment.provider.title())}, status=status.HTTP_502_BAD_GATEWAY
            )
        order.refresh_from_db()
        return Response(OrderSerializer(order, context={"request": request}).data)


# ---------------- storefront (public) ----------------

def _same_phone(a: str, b: str) -> bool:
    da, db = re.sub(r"\D", "", a or "")[-10:], re.sub(r"\D", "", b or "")[-10:]
    return bool(da) and da == db


class _PublicView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def _order(self, request):
        store = resolve_store_from_host_or_slug(
            host=request.data.get("host", "") or request.headers.get("X-Store-Host", ""),
            slug=request.data.get("store_slug", "") or request.GET.get("slug", ""),
        )
        number = str(request.data.get("order_number") or "").strip()
        if not store or not number:
            return None
        return Order.objects.filter(store=store, order_number=number).first()

    @staticmethod
    def _public_order(order):
        return {
            "order_number": order.order_number,
            "status": order.status,
            "payment_status": order.payment_status,
            "payment_gateway": order.payment_gateway,
            "total_amount": str(order.total_amount),
        }


class StorefrontPaymentVerifyView(_PublicView):
    """Called by the browser after the Razorpay/Cashfree popup. The gateway API is the source of truth."""

    def post(self, request):
        order = self._order(request)
        if not order or order.payment_gateway not in logic.GATEWAYS:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        payment = order.payments.filter(provider=order.payment_gateway).exclude(gateway_order_id="").first()
        if not payment:
            return Response({"detail": "No payment started for this order."}, status=status.HTTP_400_BAD_REQUEST)
        cfg = PaymentMethodConfig.objects.filter(store=order.store, provider=payment.provider).first()
        try:
            if payment.provider == "razorpay" and request.data.get("razorpay_signature"):
                gateway = logic.get_gateway(cfg)
                rp_order = str(request.data.get("razorpay_order_id") or "")
                rp_payment = str(request.data.get("razorpay_payment_id") or "")
                if rp_order != payment.gateway_order_id or not gateway.verify_checkout_signature(
                    rp_order, rp_payment, str(request.data["razorpay_signature"])
                ):
                    return Response({"detail": "Payment signature did not match."}, status=status.HTTP_400_BAD_REQUEST)
            logic.sync_payment(payment)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Payment verify failed for %s", order.order_number, exc_info=True)
            return Response(
                {"detail": describe_gateway_error(exc, payment.provider.title()), "order": self._public_order(order)},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        order.refresh_from_db()
        return Response({"order": self._public_order(order)})


class StorefrontPaymentRestartView(_PublicView):
    """Start a fresh payment attempt for an unpaid order (popup closed, page reloaded, etc.)."""

    def post(self, request):
        order = self._order(request)
        if not order or not _same_phone(order.customer_phone, str(request.data.get("phone") or "")):
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        if order.status != Order.STATUS_PENDING or order.payment_status != Order.PAY_AWAITING:
            return Response({"detail": "This order no longer needs payment.", "order": self._public_order(order)},
                            status=status.HTTP_400_BAD_REQUEST)
        cfg = PaymentMethodConfig.objects.filter(store=order.store, provider=order.payment_gateway, is_enabled=True).first()
        if not cfg:
            return Response({"detail": "This payment method is no longer available."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            payload = logic.start_payment(order, cfg, request=request,
                                          return_url=str(request.data.get("return_url") or "")[:500])
        except PaymentGatewayError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
        return Response({"order": self._public_order(order), "payment": payload})


class StorefrontUpiSubmitView(_PublicView):
    def post(self, request):
        order = self._order(request)
        if (
            not order
            or order.payment_gateway != "upi_manual"
            or not _same_phone(order.customer_phone, str(request.data.get("phone") or ""))
        ):
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        if order.payment_status not in (Order.PAY_AWAITING, Order.PAY_VERIFYING) or order.status != Order.STATUS_PENDING:
            return Response({"detail": "This order no longer needs payment."}, status=status.HTTP_400_BAD_REQUEST)
        utr = re.sub(r"\s", "", str(request.data.get("utr") or ""))
        if not re.fullmatch(r"[A-Za-z0-9]{6,30}", utr):
            return Response(
                {"detail": "Enter the UPI reference / UTR number from your payment app (usually 12 digits)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        logic.submit_upi_reference(order, utr)
        order.refresh_from_db()
        return Response({"order": self._public_order(order)})


# ---------------- webhooks ----------------

class _WebhookView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    provider = ""

    def post(self, request, store_slug):
        store = Store.objects.filter(slug=store_slug).first()
        cfg = PaymentMethodConfig.objects.filter(store=store, provider=self.provider).first() if store else None
        if not cfg:
            return Response({"detail": "Unknown store."}, status=status.HTTP_404_NOT_FOUND)
        gateway = logic.get_gateway(cfg)
        raw = request.body
        if not gateway.verify_webhook(raw, request.headers):
            logger.warning("Rejected %s webhook for %s: bad signature", self.provider, store_slug)
            return Response({"detail": "Invalid signature."}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            payload = json.loads(raw or b"{}")
        except ValueError:
            return Response({"detail": "Invalid JSON."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            self.handle(store, payload)
        except Exception:  # noqa: BLE001 - reply 500 so the gateway retries later
            logger.exception("Error handling %s webhook for %s", self.provider, store_slug)
            return Response({"detail": "Error"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        return Response({"ok": True})

    def handle(self, store, payload):
        raise NotImplementedError


class RazorpayWebhookView(_WebhookView):
    provider = "razorpay"

    def handle(self, store, payload):
        event = payload.get("event", "")
        body = payload.get("payload", {}) or {}
        if event.startswith("refund."):
            ent = (body.get("refund") or {}).get("entity") or {}
            refund = Refund.objects.filter(order__store=store, gateway_refund_id=ent.get("id", "")).first()
            if refund:
                mapped = {"processed": "processed", "failed": "failed"}.get(ent.get("status"), "pending")
                logic.update_refund_status(refund, mapped, ent)
            return
        order_id = ((body.get("order") or {}).get("entity") or {}).get("id") or (
            (body.get("payment") or {}).get("entity") or {}
        ).get("order_id")
        payment = Payment.objects.filter(order__store=store, provider="razorpay", gateway_order_id=order_id or "-").first()
        if payment:
            logic.sync_payment(payment)


class CashfreeWebhookView(_WebhookView):
    provider = "cashfree"

    def handle(self, store, payload):
        data = payload.get("data", {}) or {}
        if "refund" in data:
            ref = data.get("refund") or {}
            ref_id = str(ref.get("refund_id", ""))
            refund_pk = ref_id[3:] if ref_id.startswith("zr-") else None
            refund = Refund.objects.filter(order__store=store, pk=refund_pk).first() if refund_pk and refund_pk.isdigit() else None
            if refund:
                status_map = {"SUCCESS": "processed", "CANCELLED": "failed", "FAILED": "failed"}
                logic.update_refund_status(refund, status_map.get(str(ref.get("refund_status", "")).upper(), "pending"), ref)
            return
        cf_order_id = (data.get("order") or {}).get("order_id", "")
        payment = Payment.objects.filter(order__store=store, provider="cashfree", gateway_order_id=cf_order_id or "-").first()
        if payment:
            logic.sync_payment(payment)
