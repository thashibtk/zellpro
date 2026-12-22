import re
import requests


def normalize_indian_phone(phone: str) -> str:
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) == 10:
        return f"91{digits}"
    return digits


class WhatsAppCloudClient:
    """Sends WhatsApp template messages using the merchant's own Meta Cloud API credentials."""

    GRAPH_VERSION = "v21.0"

    def __init__(self, phone_number_id: str, access_token: str):
        self.phone_number_id = phone_number_id
        self.access_token = access_token

    def send_template_message(
        self,
        to_phone: str,
        template_name: str,
        body_params: list[str],
        language_code: str = "en",
    ) -> dict:
        recipient = normalize_indian_phone(to_phone)
        url = f"https://graph.facebook.com/{self.GRAPH_VERSION}/{self.phone_number_id}/messages"
        payload = {
            "messaging_product": "whatsapp",
            "to": recipient,
            "type": "template",
            "template": {
                "name": template_name,
                "language": {"code": language_code},
                "components": [
                    {
                        "type": "body",
                        "parameters": [{"type": "text", "text": str(p)} for p in body_params],
                    }
                ],
            },
        }
        headers = {
            "Authorization": f"Bearer {self.access_token}",
            "Content-Type": "application/json",
        }
        resp = requests.post(url, json=payload, headers=headers, timeout=15)
        data = resp.json()
        if not resp.ok:
            err = data.get("error", {}).get("message", resp.text)
            raise RuntimeError(f"WhatsApp API error: {err}")
        messages = data.get("messages", [])
        return {
            "message_id": messages[0].get("id", "") if messages else "",
            "raw": data,
        }
