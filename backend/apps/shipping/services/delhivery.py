import json
import uuid
import requests
from django.utils import timezone
from apps.shipping.services.base import BaseCourierProvider, CourierError


class DelhiveryCourierProvider(BaseCourierProvider):
    provider_slug = "delhivery"
    display_name = "Delhivery"
    BASE_URL = "https://track.delhivery.com"
    required_credential_keys = ("api_token",)

    def __init__(self, credentials: dict | None = None, config_settings: dict | None = None):
        super().__init__(credentials, config_settings)
        self.api_token = self.credentials.get("api_token", "")
        self.pickup_location = self.config_settings.get("pickup_location", "")

    def book_consignment(self, order) -> dict:
        store = order.store
        if self.sandbox:
            awb = f"DLV-{uuid.uuid4().hex[:9].upper()}"
            return {
                "awb_number": awb,
                "courier_name": "Delhivery",
                "label_url": "",
                "status": "booked",
                "tracking_history": [
                    {
                        "timestamp": timezone.now().isoformat(),
                        "status": "Manifested in Delhivery (Sandbox)",
                        "location": store.pickup_city or "Origin Hub",
                    }
                ],
                "raw": {"sandbox": True, "provider": "delhivery", "awb": awb},
            }

        payload = {
            "shipments": [
                {
                    "name": order.customer_name,
                    "add": order.shipping_address,
                    "pin": order.shipping_pincode,
                    "city": order.shipping_city,
                    "state": order.shipping_state,
                    "country": "India",
                    "phone": order.customer_phone,
                    "order": order.order_number,
                    "payment_mode": "COD" if order.payment_method == "COD" else "Prepaid",
                    "cod_amount": str(order.total_amount) if order.payment_method == "COD" else "0",
                    "total_amount": str(order.total_amount),
                    "weight": str(order.total_weight_grams),
                }
            ],
            "pickup_location": {"name": self.pickup_location or store.name},
        }
        resp = requests.post(
            f"{self.BASE_URL}/api/cmu/create.json",
            data={"format": "json", "data": json.dumps(payload)},
            headers={"Authorization": f"Token {self.api_token}", "Accept": "application/json"},
            timeout=20,
        )
        resp.raise_for_status()
        data = resp.json()
        packages = data.get("packages", []) or []
        awb = packages[0].get("waybill", "") if packages else ""
        if not awb:
            remarks = (packages[0].get("remarks") if packages else None) or data.get("rmk") or data
            raise CourierError(f"Delhivery did not return a waybill: {remarks}"[:400])

        return {
            "awb_number": awb,
            "courier_name": "Delhivery",
            "label_url": "",
            "status": "booked",
            "tracking_history": [
                {
                    "timestamp": timezone.now().isoformat(),
                    "status": "Manifested via Delhivery",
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
                        "status": "In Transit via Delhivery (Sandbox)",
                        "location": "Sort Center",
                    }
                ],
            }

        resp = requests.get(
            f"{self.BASE_URL}/api/v1/packages/json/",
            params={"waybill": awb_number},
            headers={"Authorization": f"Token {self.api_token}"},
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        scans = []
        shipment_data = data.get("ShipmentData", []) or []
        if shipment_data:
            scans = shipment_data[0].get("Shipment", {}).get("Scans", []) or []

        latest_status = "in_transit"
        events = []
        for s in scans:
            detail = s.get("ScanDetail", {})
            scan_txt = str(detail.get("Scan", ""))
            events.append({
                "timestamp": detail.get("ScanDateTime", ""),
                "status": scan_txt,
                "location": detail.get("ScannedLocation", ""),
            })
        if events:
            top = events[0]["status"].lower()
            if "delivered" in top:
                latest_status = "delivered"
            elif "out for delivery" in top:
                latest_status = "out_for_delivery"
            elif "rto" in top:
                latest_status = "rto"

        return {"status": latest_status, "events": events}
