import base64
import hashlib
import hmac
import uuid
import requests
from django.conf import settings


class CashfreeSubscriptionClient:
    """Cashfree Subscriptions API helper for Zellpro SaaS merchant billing."""

    def __init__(self):
        env = getattr(settings, "CASHFREE_ENV", "sandbox").lower()
        self.base_url = (
            "https://api.cashfree.com/pg"
            if env == "production"
            else "https://sandbox.cashfree.com/pg"
        )
        self.app_id = getattr(settings, "CASHFREE_APP_ID", "")
        self.secret_key = getattr(settings, "CASHFREE_SECRET_KEY", "")
        self.webhook_secret = getattr(settings, "CASHFREE_WEBHOOK_SECRET", "") or self.secret_key

    def _headers(self):
        return {
            "x-client-id": self.app_id,
            "x-client-secret": self.secret_key,
            "x-api-version": "2023-08-01",
            "Content-Type": "application/json",
        }

    def create_subscription(self, store, plan, customer_email: str, customer_phone: str, return_url: str) -> dict:
        """Create a Cashfree subscription or return a sandbox test link when credentials are absent."""
        sub_id = f"zellpro_{store.slug}_{uuid.uuid4().hex[:8]}"

        if not self.app_id or not self.secret_key:
            return {
                "subscription_id": sub_id,
                "auth_link": f"{return_url}?mock_cashfree=1&subscription_id={sub_id}&plan={plan.slug}",
                "status": "INITIALIZED",
                "sandbox_mock": True,
            }

        payload = {
            "subscription_id": sub_id,
            "plan_details": {
                "plan_id": plan.cashfree_plan_id or f"zellpro_{plan.slug}",
                "plan_name": plan.name,
                "plan_type": "PERIODIC",
                "plan_amount": float(plan.monthly_price_inr),
                "plan_currency": "INR",
                "plan_intervals": 1,
                "plan_interval_type": "MONTH",
            },
            "customer_details": {
                "customer_name": store.name,
                "customer_email": customer_email or f"owner@{store.slug}.zellpro.in",
                "customer_phone": customer_phone or "9999999999",
            },
            "subscription_meta": {
                "return_url": return_url,
            },
        }

        resp = requests.post(
            f"{self.base_url}/subscriptions",
            json=payload,
            headers=self._headers(),
            timeout=20,
        )
        resp.raise_for_status()
        data = resp.json()
        return {
            "subscription_id": data.get("subscription_id", sub_id),
            "auth_link": data.get("authorization_details", {}).get("authorization_url", ""),
            "status": data.get("subscription_status", "INITIALIZED"),
            "sandbox_mock": False,
        }

    def verify_webhook_signature(self, raw_body: bytes, timestamp: str, signature: str) -> bool:
        """Verify Cashfree webhook HMAC-SHA256 signature."""
        if not self.webhook_secret:
            return False
        signed_payload = f"{timestamp}".encode("utf-8") + raw_body
        digest = hmac.new(
            self.webhook_secret.encode("utf-8"),
            signed_payload,
            hashlib.sha256,
        ).digest()
        expected = base64.b64encode(digest).decode("utf-8")
        return hmac.compare_digest(expected, signature or "")
