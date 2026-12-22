from apps.shipping.services.delhivery import DelhiveryCourierProvider
from apps.shipping.services.dtdc import DTDCCourierProvider
from apps.shipping.services.shiprocket import ShiprocketCourierProvider

COURIER_PROVIDERS = {
    "shiprocket": ShiprocketCourierProvider,
    "delhivery": DelhiveryCourierProvider,
    "dtdc": DTDCCourierProvider,
}


def get_courier_provider(provider_slug: str, credentials: dict | None = None, config_settings: dict | None = None):
    cls = COURIER_PROVIDERS.get((provider_slug or "").lower())
    if not cls:
        raise ValueError(f"Unsupported courier provider: {provider_slug}")
    return cls(credentials=credentials, config_settings=config_settings)
