"""Cashfree Payment Gateway (PG) with the seller's own App ID / Secret Key.

Flow: create a Cashfree order → browser opens the Cashfree JS SDK with payment_session_id →
after the popup closes we ask the Cashfree API whether the order is PAID. Cashfree also calls
our notify_url (webhook) when it is publicly reachable over HTTPS.

Note: this is the seller's PG account, separate from Zellpro's own Cashfree subscription billing.
"""
import base64
import hashlib
import hmac
import re
from decimal import Decimal
import requests
from apps.payments.services.base import BasePaymentGateway, PaymentGatewayError

API_VERSION = "2023-08-01"
BASE_URLS = {"sandbox": "https://sandbox.cashfree.com/pg", "production": "https://api.cashfree.com/pg"}


class CashfreeGateway(BasePaymentGateway):
    provider_slug = "cashfree"
    display_name = "Cashfree"
    required_credential_keys = ("app_id", "secret_key")

    @property
    def environment(self) -> str:
        env = str(self.config_settings.get("environment", "sandbox")).lower()
        return env if env in BASE_URLS else "sandbox"

    @property
    def test_mode(self) -> bool:
        return self.environment == "sandbox"

    @property
    def base_url(self) -> str:
        return BASE_URLS[self.environment]

    def _headers(self) -> dict:
        return {
            "x-client-id": str(self.credentials.get("app_id", "")).strip(),
            "x-client-secret": str(self.credentials.get("secret_key", "")).strip(),
            "x-api-version": API_VERSION,
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def check_credentials(self) -> None:
        # Looking up an order that cannot exist: 404 = keys accepted, 401/403 = keys wrong.
        resp = requests.get(f"{self.base_url}/orders/zellpro-key-check", headers=self._headers(), timeout=15)
        if resp.status_code in (401, 403):
            resp.raise_for_status()

    @staticmethod
    def _phone10(phone: str) -> str:
        digits = re.sub(r"\D", "", phone or "")
        return digits[-10:] if len(digits) >= 10 else digits

    def create_payment(self, order, payment, *, return_url: str = "", notify_url: str = "") -> dict:
        cf_order_id = f"{order.order_number}-{payment.id}"
        phone = self._phone10(order.customer_phone)
        if len(phone) != 10:
            raise PaymentGatewayError("Enter a valid 10-digit mobile number to pay online.")
        order_meta = {}
        if return_url:
            sep = "&" if "?" in return_url else "?"
            order_meta["return_url"] = f"{return_url}{sep}cf_order_id={{order_id}}"
        if notify_url.startswith("https://"):
            order_meta["notify_url"] = notify_url
        body = {
            "order_id": cf_order_id,
            "order_amount": float(payment.amount),
            "order_currency": "INR",
            "customer_details": {
                "customer_id": f"c_{phone}",
                "customer_phone": phone,
                "customer_name": order.customer_name[:100],
                "customer_email": order.customer_email or "",
            },
            "order_note": f"Order {order.order_number}",
        }
        if not body["customer_details"]["customer_email"]:
            body["customer_details"].pop("customer_email")
        if order_meta:
            body["order_meta"] = order_meta
        resp = requests.post(f"{self.base_url}/orders", json=body, headers=self._headers(), timeout=20)
        resp.raise_for_status()
        data = resp.json()
        session = data.get("payment_session_id")
        if not session:
            raise PaymentGatewayError(f"Cashfree did not return a payment session: {data}"[:300])
        return {
            "gateway_order_id": cf_order_id,
            "raw": data,
            "checkout": {
                "payment_session_id": session,
                "environment": self.environment,
                "gateway_order_id": cf_order_id,
            },
        }

    def fetch_status(self, payment) -> dict:
        resp = requests.get(f"{self.base_url}/orders/{payment.gateway_order_id}", headers=self._headers(), timeout=15)
        resp.raise_for_status()
        data = resp.json()
        status = str(data.get("order_status", "")).upper()
        if status == "PAID":
            pay_id = ""
            pays = requests.get(
                f"{self.base_url}/orders/{payment.gateway_order_id}/payments", headers=self._headers(), timeout=15
            )
            if pays.ok:
                success = next((p for p in pays.json() or [] if p.get("payment_status") == "SUCCESS"), None)
                if success:
                    pay_id = str(success.get("cf_payment_id", ""))
            return {"status": "paid", "gateway_payment_id": pay_id, "raw": data}
        if status in ("EXPIRED", "TERMINATED"):
            return {"status": "failed", "gateway_payment_id": "", "error": f"Cashfree order {status.lower()}", "raw": data}
        return {"status": "created", "gateway_payment_id": "", "raw": data}

    def refund(self, payment, amount: Decimal, refund_ref: str, reason: str = "") -> dict:
        resp = requests.post(
            f"{self.base_url}/orders/{payment.gateway_order_id}/refunds",
            json={"refund_amount": float(amount), "refund_id": refund_ref[:40], "refund_note": (reason or "Refund")[:100]},
            headers=self._headers(),
            timeout=20,
        )
        resp.raise_for_status()
        data = resp.json()
        status = str(data.get("refund_status", "")).upper()
        return {
            "gateway_refund_id": str(data.get("cf_refund_id") or data.get("refund_id") or refund_ref),
            "status": "processed" if status == "SUCCESS" else ("failed" if status in ("CANCELLED", "FAILED") else "pending"),
            "raw": data,
        }

    def verify_webhook(self, raw_body: bytes, headers) -> bool:
        secret = str(self.credentials.get("secret_key", "")).strip()
        signature = headers.get("x-webhook-signature", "")
        timestamp = headers.get("x-webhook-timestamp", "")
        if not secret or not signature or not timestamp:
            return False
        digest = hmac.new(secret.encode(), timestamp.encode() + raw_body, hashlib.sha256).digest()
        return hmac.compare_digest(base64.b64encode(digest).decode(), signature)
