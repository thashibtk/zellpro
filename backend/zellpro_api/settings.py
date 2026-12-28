import os
from datetime import timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-insecure-zellpro-key-change-in-prod")
DEBUG = os.environ.get("DJANGO_DEBUG", "True").lower() in ("1", "true", "yes")
ALLOWED_HOSTS = [h.strip() for h in os.environ.get("DJANGO_ALLOWED_HOSTS", "*").split(",") if h.strip()]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "rest_framework",
    "rest_framework_simplejwt",
    "corsheaders",
    # Zellpro apps
    "apps.common",
    "apps.tenants",
    "apps.billing",
    "apps.catalog",
    "apps.orders",
    "apps.shipping",
    "apps.payments",
    "apps.notifications",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "apps.tenants.middleware.TenantMiddleware",
]

ROOT_URLCONF = "zellpro_api.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "zellpro_api.wsgi.application"
ASGI_APPLICATION = "zellpro_api.asgi.application"

# Database: PostgreSQL in Docker/VPS, SQLite fallback for frictionless local dev
if os.environ.get("POSTGRES_HOST"):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("POSTGRES_DB", "zellpro"),
            "USER": os.environ.get("POSTGRES_USER", "zellpro"),
            "PASSWORD": os.environ.get("POSTGRES_PASSWORD", "zellpro"),
            "HOST": os.environ.get("POSTGRES_HOST"),
            "PORT": os.environ.get("POSTGRES_PORT", "5432"),
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Kolkata"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# Single-VPS Media Storage
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CORS
CORS_ALLOW_ALL_ORIGINS = os.environ.get("CORS_ALLOW_ALL_ORIGINS", "True").lower() in ("1", "true", "yes")
CORS_ALLOW_HEADERS = [
    "accept",
    "authorization",
    "content-type",
    "origin",
    "x-requested-with",
    "x-store-host",
    "x-store-slug",
]

# REST Framework + JWT
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=12),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=14),
}

# Celery (runs eagerly in-process if CELERY_BROKER_URL is not configured)
CELERY_BROKER_URL = os.environ.get("CELERY_BROKER_URL", "")
CELERY_RESULT_BACKEND = os.environ.get("CELERY_RESULT_BACKEND", "")
CELERY_TASK_ALWAYS_EAGER = not bool(CELERY_BROKER_URL)
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_BEAT_SCHEDULE = {
    "sync-active-shipments": {
        "task": "apps.shipping.tasks.sync_active_shipments_task",
        "schedule": 1800.0,  # Every 30 minutes
    },
    "expire-unpaid-orders": {
        "task": "apps.payments.tasks.expire_unpaid_orders_task",
        "schedule": 900.0,  # Every 15 minutes
    },
}

# Public HTTPS base URL of this API (e.g. https://api.zellpro.in). Used to build the payment
# webhook URLs sellers paste into Razorpay/Cashfree. Falls back to the incoming request's host.
PUBLIC_API_BASE_URL = os.environ.get("PUBLIC_API_BASE_URL", "")

# Zellpro SaaS Settings
ZELLPRO_ROOT_DOMAIN = os.environ.get("ZELLPRO_ROOT_DOMAIN", "zellpro.in")
# Custom domains: sellers point a CNAME at this host (blank = the store's own <slug>.<root domain> address).
CUSTOM_DOMAIN_CNAME_TARGET = os.environ.get("CUSTOM_DOMAIN_CNAME_TARGET", "")
# Public IPv4 of the storefront server, for root domains (mybrand.com) that can't use a CNAME. Blank = ask for www.
CUSTOM_DOMAIN_A_RECORD = os.environ.get("CUSTOM_DOMAIN_A_RECORD", "")
ENCRYPTION_KEY = os.environ.get("ENCRYPTION_KEY", "")

# Cashfree Subscriptions
CASHFREE_ENV = os.environ.get("CASHFREE_ENV", "sandbox")
CASHFREE_APP_ID = os.environ.get("CASHFREE_APP_ID", "")
CASHFREE_SECRET_KEY = os.environ.get("CASHFREE_SECRET_KEY", "")
CASHFREE_WEBHOOK_SECRET = os.environ.get("CASHFREE_WEBHOOK_SECRET", "")

# Courier settings (Shiprocket, Delhivery, DTDC)
# A courier books real shipments as soon as the merchant has saved its credentials.
# Set COURIER_SANDBOX_MODE=True to force fake test AWBs for every store (e.g. on staging).
# DTDC_SANDBOX_MODE is the old name of this switch and is still honoured if set.
COURIER_SANDBOX_MODE = os.environ.get(
    "COURIER_SANDBOX_MODE", os.environ.get("DTDC_SANDBOX_MODE", "False")
).lower() in ("1", "true", "yes")

# DTDC endpoints
DTDC_API_BASE_URL = os.environ.get(
    "DTDC_API_BASE_URL",
    "https://app.shipsy.in/api/customer/integration/consignment/softdata",
)
DTDC_TRACKING_URL = os.environ.get(
    "DTDC_TRACKING_URL",
    "https://blktracksvc.dtdc.com/dtdc-api/rest/JSONCnTrk/getTrackDetails",
)
