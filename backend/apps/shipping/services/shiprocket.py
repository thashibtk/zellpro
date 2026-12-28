import uuid
import requests
from django.utils import timezone
from apps.shipping.services.base import BaseCourierProvider, CourierError


class ShiprocketCourierProvider(BaseCourierProvider):
    provider_slug = "shiprocket"
    display_name = "Shiprocket"
    BASE_URL = "https://apiv2.shiprocket.in/v1/external"
    required_credential_keys = ("email", "password")

    def __init__(self, credentials: dict | None = None, config_settings: dict | None = None):
        super().__init__(credentials, config_settings)
        self.email = self.credentials.get("email", "")
        self.password = self.credentials.get("password", "")
        self.pickup_location = self.config_settings.get("pickup_location", "Primary")

    def _authenticate(self) -> str:
        resp = requests.post(
            f"{self.BASE_URL}/auth/login",
            json={"email": self.email, "password": self.password},
            timeout=15,
        )
        resp.raise_for_status()
        token = resp.json().get("token")
        if not token:
            raise CourierError("Shiprocket login failed: check the API email and password in Settings.")
        return token

    def book_consignment(self, order) -> dict:
        store = order.store
        if self.sandbox:
            awb = f"SR-{uuid.uuid4().hex[:9].upper()}"
            return {
                "awb_number": awb,
                "courier_name": "Shiprocket",
                "label_url": "",
                "status": "booked",
                "tracking_history": [
                    {
                        "timestamp": timezone.now().isoformat(),
                        "status": "Order Created in Shiprocket (Sandbox)",
                        "location": store.pickup_city or "Pickup Hub",
                    }
                ],
                "raw": {"sandbox": True, "provider": "shiprocket", "awb": awb},
            }

        token = self._authenticate()
        headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
        payload = {
            "order_id": order.order_number,
            "order_date": order.created_at.strftime("%Y-%m-%d %H:%M"),
            "pickup_location": self.pickup_location,
            "billing_customer_name": order.customer_name,
            "billing_last_name": "",
            "billing_address": order.shipping_address,
            "billing_city": order.shipping_city,
            "billing_pincode": order.shipping_pincode,
            "billing_state": order.shipping_state,
            "billing_country": "India",
            "billing_email": order.customer_email or store.support_email or "buyer@example.com",
            "billing_phone": order.customer_phone,
            "shipping_is_billing": True,
            "order_items": [
                {
                    "name": i.title,
                    "sku": i.sku or f"SKU-{i.id}",
                    "units": i.quantity,
                    "selling_price": float(i.unit_price),
                }
                for i in order.items.all()
            ],
            "payment_method": "COD" if order.payment_method == "COD" else "Prepaid",
            "sub_total": float(order.total_amount),
            "length": 20,
            "breadth": 15,
            "height": 10,
            "weight": round(max(0.1, order.total_weight_grams / 1000.0), 2),
        }
        resp = requests.post(f"{self.BASE_URL}/orders/create/adhoc", json=payload, headers=headers, timeout=20)
        resp.raise_for_status()
        data = resp.json()

        shipment_id = data.get("shipment_id")
        if not shipment_id:
            reason = data.get("message") or data.get("errors") or data
            raise CourierError(f"Shiprocket did not create the shipment: {reason}"[:400])
        awb = data.get("awb_code", "")
        courier_name = data.get("courier_name", "Shiprocket")
        if shipment_id and not awb:
            awb_resp = requests.post(
                f"{self.BASE_URL}/courier/assign/awb",
                json={"shipment_id": shipment_id},
                headers=headers,
                timeout=20,
            )
            awb_resp.raise_for_status()
            awb_json = awb_resp.json()
            awb_data = (awb_json.get("response") or {}).get("data") or {}
            awb = awb_data.get("awb_code", "")
            courier_name = awb_data.get("courier_name", courier_name)
            if not awb:
                reason = awb_json.get("message") or awb_json
                raise CourierError(
                    f"Shiprocket created shipment {shipment_id} but could not assign a courier/AWB: {reason}"[:400]
                )

        return {
            "awb_number": awb,
            "courier_name": courier_name,
            "label_url": "",
            "status": "booked",
            "tracking_history": [
                {
                    "timestamp": timezone.now().isoformat(),
                    "status": "Booked via Shiprocket",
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
                        "status": "In Transit via Shiprocket (Sandbox)",
                        "location": "Transit Hub",
                    }
                ],
            }

        token = self._authenticate()
        resp = requests.get(
            f"{self.BASE_URL}/courier/track/awb/{awb_number}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        activities = data.get("tracking_data", {}).get("shipment_track_activities", []) or []
        latest_status = "in_transit"
        if activities:
            act = str(activities[0].get("activity", "")).lower()
            if "delivered" in act:
                latest_status = "delivered"
            elif "out for delivery" in act:
                latest_status = "out_for_delivery"
            elif "rto" in act:
                latest_status = "rto"

        events = [
            {
                "timestamp": a.get("date", ""),
                "status": a.get("activity", ""),
                "location": a.get("location", ""),
            }
            for a in activities
        ]
        return {"status": latest_status, "events": events}
