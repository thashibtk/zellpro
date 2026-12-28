from abc import ABC, abstractmethod
import requests
from django.conf import settings


class CourierError(Exception):
    """A booking or tracking call failed; the message is safe to show to the merchant."""


def describe_courier_error(exc: Exception, provider_name: str = "Courier") -> str:
    """Turn any adapter exception into a short, readable message for the merchant."""
    if isinstance(exc, CourierError):
        return str(exc)
    if isinstance(exc, requests.Timeout):
        return f"{provider_name} did not respond in time. Please try again."
    if isinstance(exc, requests.ConnectionError):
        return f"Could not connect to {provider_name}. Check the server's internet connection."
    if isinstance(exc, requests.HTTPError) and exc.response is not None:
        resp = exc.response
        detail = ""
        try:
            body = resp.json()
            if isinstance(body, dict):
                detail = body.get("message") or body.get("rmk") or body.get("error") or body.get("detail") or ""
                if not detail and body.get("errors"):
                    detail = str(body["errors"])
            if not detail:
                detail = str(body)
        except ValueError:
            detail = resp.text or ""
        if resp.status_code in (401, 403):
            prefix = f"{provider_name} rejected the credentials ({resp.status_code})"
        else:
            prefix = f"{provider_name} returned an error ({resp.status_code})"
        detail = " ".join(str(detail).split())[:300]
        return f"{prefix}: {detail}" if detail else prefix
    return f"{provider_name} booking failed: {exc}"[:400]


class BaseCourierProvider(ABC):
    """Pluggable interface for Indian courier partners & aggregators (Shiprocket, Delhivery, DTDC, etc.)."""

    provider_slug: str = ""
    display_name: str = ""
    # Credential keys that must all be filled in before real (live) API calls are made.
    required_credential_keys: tuple[str, ...] = ()

    def __init__(self, credentials: dict | None = None, config_settings: dict | None = None):
        self.credentials = credentials or {}
        self.config_settings = config_settings or {}
        # Test mode (fake AWBs, no API calls) when forced globally or when the merchant
        # has not saved complete credentials for this courier yet.
        self.sandbox = bool(getattr(settings, "COURIER_SANDBOX_MODE", False)) or not self.has_credentials()

    def has_credentials(self) -> bool:
        return all(str(self.credentials.get(k, "")).strip() for k in self.required_credential_keys)

    @abstractmethod
    def book_consignment(self, order) -> dict:
        """Return dict with awb_number, courier_name, status, label_url, tracking_history, raw."""

    @abstractmethod
    def fetch_tracking(self, awb_number: str) -> dict:
        """Return dict with status and events list."""
