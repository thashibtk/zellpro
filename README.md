# Zellpro by Boomspace

Multi-tenant, subscription-based e-commerce SaaS platform (**Django + DRF + Celery** backend on VPS, **Next.js App Router** frontend on Vercel).

## Key Features
- **Multi-Tenant Storefronts & Website Customizer:** Subdomain (`<slug>.zellpro.in`) and custom domain routing via Next.js Middleware (`frontend/src/middleware.ts`), paired with a JSON-driven visual website builder (`/admin/builder`).
- **Cashfree SaaS Subscriptions:** Plan tiers (`Starter`, `Growth`, `Scale`), 14-day trial on signup, Cashfree checkout session & HMAC-SHA256 webhook verification (`backend/apps/billing`).
- **Multi-Courier Shipping & COD (Shiprocket, Delhivery, DTDC):** Pluggable courier adapters (`backend/apps/shipping/services/`) with per-merchant encrypted credentials, auto-AWB generation on order confirmation or bulk action, COD support, and periodic Celery Beat tracking sync.
- **BYO WhatsApp Business Cloud API:** Each merchant connects their own Meta WABA / Phone Number ID / Permanent Access Token (encrypted at rest) for order confirmation & tracking alerts (`backend/apps/notifications`).
- **Zero-Storage Bulk Printing:** Browser-based 4×6 thermal shipping labels (with inline SVG barcode) and A4 GST invoices (`/admin/orders/print`) — zero PDF storage required.
- **VPS Media Storage:** Tenant-scoped local filesystem uploads auto-resized & converted to WebP via Pillow (`backend/apps/common/images.py`).

---

## Local Development

### 1. Backend (Django)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000
```
*In local dev without `POSTGRES_HOST` or `CELERY_BROKER_URL` set, Django uses SQLite and runs Celery tasks eagerly in-process.*

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` for Zellpro SaaS, `/auth` to create a store, `/admin` for the merchant dashboard, and `http://<your-slug>.localhost:3000` (or `/sites/<your-slug>`) for the live storefront.

### Running Tests & Build
```bash
# Backend tests
cd backend && .\.venv\Scripts\pytest.exe -v

# Frontend production build
cd frontend && npm run build
```

For teammate onboarding, architecture notes, and Git/PR workflow, see [CONTRIBUTING.md](CONTRIBUTING.md).
