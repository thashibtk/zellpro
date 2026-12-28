"""Razorpay Standard Checkout with the seller's own API keys.

Flow: create a Razorpay order → browser opens checkout.js with key_id + order_id →
browser posts back razorpay_payment_id/order_id/signature → we verify the signature with
the seller's key_secret and confirm with the API. Webhooks (optional) are a backup.
"""
import hashlib
import hmac
from decimal import Decimal
import requests
from apps.payments.services.base import BasePaymentGateway, PaymentGatewayError, to_paise

API = "https://api.razorpay.com/v1"


class RazorpayGateway(BasePaymentGateway):
    provider_slug = "razorpay"
    display_name = "Razorpay"
    required_credential_keys = ("key_id", "key_secret")

    @property
    def key_id(self) -> str:
        return str(self.credentials.get("key_id", "")).strip()

    @property
    def key_secret(self) -> str:
        return str(self.credentials.get("key_secret", "")).strip()

    @property
    def test_mode(self) -> bool:
        return self.key_id.startswith("rzp_test_")

    def _auth(self):
        return (self.key_id, self.key_secret)

    def check_credentials(self) -> None:
        if not self.key_id.startswith(("rzp_test_", "rzp_live_")):
            raise PaymentGatewayError("Razorpay Key ID should start with rzp_test_ or rzp_live_.")
        resp = requests.get(f"{API}/orders", params={"count": 1}, auth=self._auth(), timeout=15)
        resp.raise_for_status()

    def create_payment(self, order, payment, *, return_url: str = "", notify_url: str = "") -> dict:
        resp = requests.post(
            f"{API}/orders",
            json={
                "amount": to_paise(payment.amount),
                "currency": "INR",
                "receipt": f"{order.order_number}-{payment.id}"[:40],
                "notes": {"zellpro_order": order.order_number, "zellpro_payment": str(payment.id)},
            },
            auth=self._auth(),
            timeout=20,
        )
        resp.raise_for_status()
        data = resp.json()
        if not data.get("id"):
            raise PaymentGatewayError(f"Razorpay did not create an order: {data}"[:300])
        return {
            "gateway_order_id": data["id"],
            "raw": data,
            "checkout": {
                "key_id": self.key_id,
                "gateway_order_id": data["id"],
                "amount_paise": data.get("amount", to_paise(payment.amount)),
                "currency": "INR",
            },
        }

    def verify_checkout_signature(self, gateway_order_id: str, payment_id: str, signature: str) -> bool:
        expected = hmac.new(
            self.key_secret.encode(), f"{gateway_order_id}|{payment_id}".encode(), hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(expected, signature or "")

    def fetch_status(self, payment) -> dict:
        resp = requests.get(f"{API}/orders/{payment.gateway_order_id}/payments", auth=self._auth(), timeout=15)
        resp.raise_for_status()
        items = resp.json().get("items", []) or []
        captured = next((p for p in items if p.get("status") == "captured"), None)
        if captured:
            return {"status": "paid", "gateway_payment_id": captured["id"], "raw": captured}
        authorized = next((p for p in items if p.get("status") == "authorized"), None)
        if authorized:
            # Capture it so the money actually settles to the seller (if auto-capture is off).
            cap = requests.post(
                f"{API}/payments/{authorized['id']}/capture",
                json={"amount": authorized["amount"], "currency": authorized.get("currency", "INR")},
                auth=self._auth(),
                timeout=20,
            )
            cap.raise_for_status()
            return {"status": "paid", "gateway_payment_id": authorized["id"], "raw": cap.json()}
        if items and all(p.get("status") == "failed" for p in items):
            last = items[0]
            return {
                "status": "failed",
                "gateway_payment_id": last.get("id", ""),
                "error": last.get("error_description") or "Payment failed",
                "raw": last,
            }
        return {"status": "created", "gateway_payment_id": "", "raw": {"items": len(items)}}

    def refund(self, payment, amount: Decimal, refund_ref: str, reason: str = "") -> dict:
        if not payment.gateway_payment_id:
            raise PaymentGatewayError("This Razorpay payment has no payment ID to refund.")
        resp = requests.post(
            f"{API}/payments/{payment.gateway_payment_id}/refund",
            json={"amount": to_paise(amount), "receipt": refund_ref[:40], "notes": {"reason": reason[:200]}},
            auth=self._auth(),
            timeout=20,
        )
        resp.raise_for_status()
        data = resp.json()
        return {
            "gateway_refund_id": data.get("id", ""),
            "status": "processed" if data.get("status") == "processed" else "pending",
            "raw": data,
        }

    def verify_webhook(self, raw_body: bytes, headers) -> bool:
        secret = str(self.credentials.get("webhook_secret", "")).strip()
        signature = headers.get("X-Razorpay-Signature", "")
        if not secret or not signature:
            return False
        expected = hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature)
