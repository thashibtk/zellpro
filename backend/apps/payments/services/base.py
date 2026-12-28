from abc import ABC, abstractmethod
from decimal import Decimal, ROUND_HALF_UP
import requests


class PaymentGatewayError(Exception):
    """A gateway call failed; the message is safe to show to the merchant or customer."""


def to_paise(amount: Decimal) -> int:
    return int((Decimal(amount) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def describe_gateway_error(exc: Exception, provider_name: str) -> str:
    if isinstance(exc, PaymentGatewayError):
        return str(exc)
    if isinstance(exc, requests.Timeout):
        return f"{provider_name} did not respond in time. Please try again."
    if isinstance(exc, requests.ConnectionError):
        return f"Could not connect to {provider_name}."
    if isinstance(exc, requests.HTTPError) and exc.response is not None:
        resp = exc.response
        detail = ""
        try:
            body = resp.json()
            if isinstance(body, dict):
                err = body.get("error")
                if isinstance(err, dict):
                    detail = err.get("description") or err.get("reason") or ""
                detail = detail or body.get("message") or body.get("error_description") or ""
                detail = detail or str(body)
        except ValueError:
            detail = resp.text or ""
        detail = " ".join(str(detail).split())[:300]
        if resp.status_code in (401, 403):
            return f"{provider_name} rejected the API keys ({resp.status_code}){': ' + detail if detail else ''}"
        return f"{provider_name} error ({resp.status_code}){': ' + detail if detail else ''}"
    return f"{provider_name} error: {exc}"[:400]


class BasePaymentGateway(ABC):
    provider_slug = ""
    display_name = ""
    required_credential_keys: tuple[str, ...] = ()

    def __init__(self, credentials: dict | None = None, config_settings: dict | None = None):
        self.credentials = credentials or {}
        self.config_settings = config_settings or {}

    def has_credentials(self) -> bool:
        return all(str(self.credentials.get(k, "")).strip() for k in self.required_credential_keys)

    @property
    @abstractmethod
    def test_mode(self) -> bool:
        """True when these keys point at the gateway's test/sandbox environment (no real money)."""

    @abstractmethod
    def check_credentials(self) -> None:
        """Raise PaymentGatewayError if the keys are wrong."""

    @abstractmethod
    def create_payment(self, order, payment, *, return_url: str = "", notify_url: str = "") -> dict:
        """Create the gateway-side order. Return {"gateway_order_id": ..., "checkout": {...public data for the browser}}."""

    @abstractmethod
    def fetch_status(self, payment) -> dict:
        """Ask the gateway for the truth. Return {"status": "paid"|"failed"|"created", "gateway_payment_id": ..., "raw": ...}."""

    @abstractmethod
    def refund(self, payment, amount: Decimal, refund_ref: str, reason: str = "") -> dict:
        """Return {"gateway_refund_id": ..., "status": "pending"|"processed", "raw": ...}."""

    @abstractmethod
    def verify_webhook(self, raw_body: bytes, headers) -> bool:
        """True if the webhook really came from the gateway for this seller's account."""
