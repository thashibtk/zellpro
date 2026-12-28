# Zellpro by Boomspace — Developer Handoff & Contribution Guide

Welcome! This guide has everything you need to set up **Zellpro**, understand the codebase, make changes safely, run tests, and push commits to GitHub while the maintainer is away.

**Repository:** `https://github.com/thashibtk/zellpro.git` (`main` branch)

---

## 1. Quick Local Setup (First Time)

### Prerequisites
- **Python 3.12+**
- **Node.js 22+** and **npm**
- **Git**

### Step 1: Clone & Set Up Backend (`backend/`)
```bash
git clone https://github.com/thashibtk/zellpro.git
cd zellpro/backend

python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # optional for local dev; SQLite + eager Celery work without .env
python manage.py migrate
```

### Step 2: Set Up Frontend (`frontend/`)
```bash
cd ../frontend
npm install
copy .env.local.example .env.local
```

### Step 3: Run Both Servers
Open two terminals:

**Terminal 1 (Django API on `:8000`):**
```bash
cd backend
# Windows: .\.venv\Scripts\python.exe manage.py runserver 8000
# macOS/Linux: .venv/bin/python manage.py runserver 8000
```

**Terminal 2 (Next.js App on `:3000`):**
```bash
cd frontend
npm run dev
```

### Step 4: Create or Seed a Demo Store
1. Open `http://localhost:3000/auth?mode=signup` and create a store (e.g., slug `retro`).
2. Seed sample categories, products, orders, courier configs, and WhatsApp logs for that store:
   ```bash
   cd backend
   python manage.py seed_store --slug retro
   ```
3. Visit:
   - **Merchant Studio:** `http://localhost:3000/admin`
   - **Live Storefront:** `http://localhost:3000/sites/retro`
   - **Order Tracking:** `http://localhost:3000/sites/retro/track`

---

## 2. Project Architecture Overview

### Backend (`backend/` — Django 5 + DRF + Celery)
- `zellpro_api/settings.py` — Uses PostgreSQL if `POSTGRES_HOST` is set, otherwise **SQLite (`db.sqlite3`)**. Uses Redis/Celery if `CELERY_BROKER_URL` is set, otherwise runs Celery tasks eagerly in-process.
- `apps/common/`
  - `encryption.py` — Fernet encryption for merchant courier & WhatsApp tokens.
  - `images.py` — Pillow resize (`max_width=1600`) + WebP conversion for local VPS media storage.
- `apps/tenants/` — `Store`, `StoreMember`, `TenantMiddleware` (host/slug resolution), `theme_config` JSON, and `management/commands/seed_store.py`.
- `apps/billing/` — `SaaSPlan`, `MerchantSubscription`, Cashfree Subscriptions API client & webhook verification.
- `apps/catalog/` — `Category` (with `subtitle` & WebP `image`), `Product` (`features`, `specifications`, `views_count`), `ProductVariant`, `ProductImage`.
- `apps/orders/` — `Order`, `OrderItem`, storefront checkout, tracking endpoint, and zero-storage bulk-print JSON endpoint (`/api/v1/orders/bulk-print/`).
- `apps/shipping/` — Pluggable courier adapters in `services/` (`shiprocket.py`, `delhivery.py`, `dtdc.py`) registered in `services/factory.py`, `CourierConfig`, `Shipment`, and Celery tracking sync tasks.
- `apps/notifications/` — BYO Meta WhatsApp Cloud API (`WhatsAppConfig`, `NotificationLog`, `MerchantActivityFeedView`).

### Frontend (`frontend/` — Next.js 15 App Router + TypeScript + Tailwind CSS v4)
- `src/middleware.ts` — Rewrites `<slug>.zellpro.in` / `<slug>.localhost` and custom domains to `/sites/[host]`.
- `src/app/page.tsx` — Public SaaS landing page.
- `src/app/auth/page.tsx` — Merchant login & store signup.
- `src/app/admin/` — Merchant Studio:
  - `page.tsx` — Operations Ledger dashboard & interactive Revenue/Order Flow chart.
  - `products/page.tsx` & `products/[id]/page.tsx` — Catalog list, `+ Add Product` drawer, and product details/stock manager.
  - `categories/page.tsx` & `categories/[id]/page.tsx` — Categories manager, cover image edit, and product assignment.
  - `orders/page.tsx`, `orders/[id]/page.tsx`, `orders/print/page.tsx` — Filterable/paginated orders, Order Details, and zero-storage 4×6 label / A4 invoice browser printing (`BarcodeSvg.tsx`).
  - `builder/page.tsx` — Site Design studio (live browser preview, template switcher, and 8 slide-over editors).
  - `settings/page.tsx` — Cashfree plans, courier integrations (`Shiprocket`, `Delhivery`, `DTDC`), BYO WhatsApp Cloud API, and pickup/COD settings.
- `src/app/sites/[host]/` — Dynamic tenant storefront (`StorefrontView.tsx`) and `/track` page.

---

## 3. Environment & Secrets Rules

* **Never commit** `.env`, `backend/.env`, `frontend/.env.local`, `db.sqlite3`, `backend/media/`, `.venv/`, `frontend/node_modules/`, or `frontend/.next/`.
* Reference templates are tracked in:
  * `backend/.env.example`
  * `frontend/.env.local.example`
* **Note on sandbox modes:** Without live `CASHFREE_*` keys, Cashfree runs in mock upgrade mode. Each courier (Shiprocket/Delhivery/DTDC) generates fake test AWB codes until the merchant saves its credentials in Settings, then books real shipments (the Settings page shows a **Live**/**Test** badge). Set `COURIER_SANDBOX_MODE=True` to force test mode for every store (e.g. staging). `DTDC_SANDBOX_MODE` is the old name and is still honoured.
* **Store checkout payments (`backend/apps/payments`):** each seller connects their *own* Razorpay / Cashfree account (keys encrypted at rest) or a UPI ID ("Pay via UPI & Notify") under **Settings → Payment Methods**. Online/UPI orders stay `pending` / `awaiting_payment` until the gateway confirms the payment (or the seller approves the UPI reference); only then is the order confirmed, WhatsApp sent and the courier auto-booked. Unpaid orders are cancelled after 2 hours by the `expire_unpaid_orders_task` Celery Beat job (stock is returned). Set `PUBLIC_API_BASE_URL` (HTTPS) in production so the webhook URLs sellers paste into Razorpay/Cashfree are correct. Use `rzp_test_` keys / Cashfree sandbox to test without real money.

---

## 4. Making Changes & Git Workflow

### Step-by-Step Workflow
1. **Pull latest `main` and create a feature branch:**
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/short-description
   ```
2. **If you edit Django models**, generate and apply migrations and commit the migration files:
   ```bash
   cd backend
   python manage.py makemigrations
   python manage.py migrate
   ```
3. **Run verification checks before committing:**
   ```bash
   # Backend tests
   cd backend
   pytest -v

   # Frontend TypeScript check
   cd ../frontend
   npx tsc --noEmit
   ```
   *(Important: Stop `npm run dev` before running `npm run build`, because overwriting `.next/` while the dev server is running causes stale chunk errors.)*
4. **Commit & push your branch:**
   ```bash
   git status
   git add <files>
   git commit -m "feat: clear description of change"
   git push -u origin feat/short-description
   ```
   Open a Pull Request on GitHub (`thashibtk/zellpro`) or merge to `main` once verified.

---

## 5. Pending Production / Integration Tasks (Good Next Pickups)
- Wire live **Cashfree Subscriptions** credentials in `backend/.env` and test webhook delivery (`/api/v1/billing/webhooks/cashfree/`).
- Verify live AWB booking payloads against real **Shiprocket**, **Delhivery**, and **DTDC** merchant credentials (`COURIER_SANDBOX_MODE=False`, the default).
- Test **Meta WhatsApp Cloud API** approved templates end-to-end from a merchant's WABA account.
- Add storefront prepaid checkout gateway (Cashfree PG) alongside COD in `PublicStorefrontCheckoutView`.
- Configure production deployment: **Vercel** for `frontend/` (with wildcard domain `*.zellpro.in`) and **VPS** (Gunicorn + Nginx + Postgres + Redis + Celery + `/media/`) for `backend/`.
