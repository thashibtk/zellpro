import uuid
import requests
from django.conf import settings
from django.utils import timezone
from apps.shipping.services.base import BaseCourierProvider, CourierError


class DTDCCourierProvider(BaseCourierProvider):
    provider_slug = "dtdc"
    display_name = "DTDC"
    required_credential_keys = ("customer_code", "api_key")

    def __init__(self, credentials: dict | None = None, config_settings: dict | None = None):
        super().__init__(credentials, config_settings)
        self.customer_code = self.credentials.get("customer_code", "")
        self.api_key = self.credentials.get("api_key", "")
        self.service_type = self.config_settings.get("service_type", "B2C PRIORITY")

    def book_consignment(self, order) -> dict:
        store = order.store
        if self.sandbox:
            awb = f"DTDC-{uuid.uuid4().hex[:9].upper()}"
            return {
                "awb_number": awb,
                "courier_name": "DTDC",
                "label_url": "",
                "status": "booked",
                "tracking_history": [
                    {
                        "timestamp": timezone.now().isoformat(),
                        "status": "Booked (Sandbox)",
                        "location": store.pickup_city or "Origin Hub",
                    }
                ],
                "raw": {"sandbox": True, "provider": "dtdc", "awb": awb},
            }

        missing = [
            label
            for label, val in (
                ("pickup address", store.pickup_address),
                ("pickup pincode", store.pickup_pincode),
                ("pickup city", store.pickup_city),
                ("pickup state", store.pickup_state),
            )
            if not (val or "").strip()
        ]
        if missing:
            raise CourierError(f"Add your {', '.join(missing)} in Settings before booking with DTDC.")

        is_cod = order.payment_method == "COD"
        payload = {
            "consignments": [
                {
                    "customer_code": self.customer_code,
                    "service_type_id": self.service_type,
                    "load_type": "NON-DOCUMENT",
                    "description": ", ".join(i.title for i in order.items.all())[:100] or "Ecommerce Order",
                    "weight_unit": "kg",
                    "weight": str(round(max(0.1, order.total_weight_grams / 1000.0), 2)),
                    "declared_value": str(order.total_amount),
                    "cod_collection_mode": "cash" if is_cod else "",
                    "cod_amount": str(order.total_amount) if is_cod else "0",
                    "num_pieces": "1",
                    "customer_reference_number": order.order_number,
                    "origin_details": {
                        "name": store.name,
                        "phone": store.support_phone,
                        "address_line_1": store.pickup_address,
                        "pincode": store.pickup_pincode,
                        "city": store.pickup_city,
                        "state": store.pickup_state,
                    },
                    "destination_details": {
                        "name": order.customer_name,
                        "phone": order.customer_phone,
                        "address_line_1": order.shipping_address,
                        "pincode": order.shipping_pincode,
                        "city": order.shipping_city,
                        "state": order.shipping_state,
                    },
                }
            ]
        }
        resp = requests.post(
            settings.DTDC_API_BASE_URL,
            json=payload,
            headers={"api-key": self.api_key, "Content-Type": "application/json"},
            timeout=20,
        )
        resp.raise_for_status()
        data = resp.json()

        awb = ""
        if isinstance(data.get("data"), list) and data["data"]:
            awb = data["data"][0].get("reference_number", "") or data["data"][0].get("awb_number", "")
        if not awb:
            raise CourierError(f"DTDC did not return an AWB number: {data}"[:400])

        return {
            "awb_number": awb,
            "courier_name": "DTDC",
            "label_url": "",
            "status": "booked",
            "tracking_history": [
                {
                    "timestamp": timezone.now().isoformat(),
                    "status": "Consignment Booked",
                    "location": store.pickup_city or "Origin",
                }
            ],
            "raw": data,
        }

    def fetch_tracking(self, awb_number: str) -> dict:
        if self.sandbox:
            return {
                "status": "in_transit",
                "events": [
                    {
                        "timestamp": timezone.now().isoformat(),
                        "status": "In Transit (Sandbox)",
                        "location": "Regional Hub",
                    }
                ],
            }

        resp = requests.post(
            settings.DTDC_TRACKING_URL,
            json={"trkType": "cnno", "strcnno": awb_number, "addtnlDtl": "Y"},
            headers={"X-Access-Token": self.api_key, "Content-Type": "application/json"},
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        track_details = data.get("trackDetails", []) or []
        latest_status = "in_transit"
        if track_details:
            action = str(track_details[0].get("strAction", "")).lower()
            if "delivered" in action:
                latest_status = "delivered"
            elif "out for delivery" in action:
                latest_status = "out_for_delivery"
            elif "rto" in action or "return" in action:
                latest_status = "rto"

        events = [
            {
                "timestamp": f"{d.get('strActionDate', '')} {d.get('strActionTime', '')}".strip(),
                "status": d.get("strAction", ""),
                "location": d.get("strOrigin", "") or d.get("strDestination", ""),
            }
            for d in track_details
        ]
        return {"status": latest_status, "events": events}
