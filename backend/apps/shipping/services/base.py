from abc import ABC, abstractmethod


class BaseCourierProvider(ABC):
    """Pluggable interface for Indian courier partners & aggregators (Shiprocket, Delhivery, DTDC, etc.)."""

    provider_slug: str = ""
    display_name: str = ""

    def __init__(self, credentials: dict | None = None, config_settings: dict | None = None):
        self.credentials = credentials or {}
        self.config_settings = config_settings or {}

    @abstractmethod
    def book_consignment(self, order) -> dict:
        """Return dict with awb_number, courier_name, status, label_url, tracking_history, raw."""

    @abstractmethod
    def fetch_tracking(self, awb_number: str) -> dict:
        """Return dict with status and events list."""
