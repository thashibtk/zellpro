import base64
import hashlib
from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings


def _get_fernet() -> Fernet:
    """Return a Fernet instance derived from ENCRYPTION_KEY or SECRET_KEY."""
    configured = getattr(settings, "ENCRYPTION_KEY", "") or ""
    if configured:
        return Fernet(configured.encode("utf-8"))
    # Deterministic dev fallback derived from SECRET_KEY so local dev works out-of-the-box.
    digest = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_secret(plaintext: str) -> str:
    if not plaintext:
        return ""
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    if not ciphertext:
        return ""
    try:
        return _get_fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return ""
