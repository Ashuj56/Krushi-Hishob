# KrushiHishob 🌿 — Cotton Picking & Payment Ledger

A **100% offline-first**, mobile-first web application and Android APK (Capacitor + PWA) built for Indian cotton farmers to manage cotton-picking labourers, daily weights, rates, and payments — without maintaining a physical notebook.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18 + Vite (Installable **PWA**) |
| **Android App** | Capacitor (`com.krushihishob.app`) + self-hosted **OTA updates** (`@capgo/capacitor-updater`) |
| **Backend** | Node.js + Express (`50kb` JSON limit, `120 req/min` per-IP rate limiter) |
| **Database** | **Supabase PostgreSQL** (`pg.Pool` max `15`, SSL, composite indexes, soft-deletes) |
| **Auth & Security** | HS256 **JWT** (`Authorization: Bearer` + `HttpOnly` cookie) + strict `farmer_id` isolation |
| **Caching & Sync** | Backend per-farmer TTL cache (`1000`-entry cap) + Frontend SWR cache & FIFO offline sync queue |

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client["Farmer Device (Mobile Web / PWA / Capacitor Android APK)"]
        UI["React 18 UI (EN / HI / MR)"]
        API["api.js (SWR Cache + Offline Queue + client_tx_id)"]
        LS[("localStorage: kh_cache & kh_sync_queue")]
        OTA["otaUpdater.js (@capgo/capacitor-updater)"]
        UI --> API
        API <--> LS
        UI --> OTA
    end

    subgraph Release["CI/CD & OTA (GitHub)"]
        GHA["GitHub Actions (build_android.yaml)"]
        GHR["GitHub Releases (ota-latest: version.json + dist.zip)"]
        GHA --> GHR
    end

    subgraph Backend["Backend API (Node.js + Express on Render)"]
        APP["app.js (50kb JSON + 120 req/min Rate Limiter)"]
        AUTH["auth.js (HS256 JWT Verification)"]
        CACHE[("cache.js (Per-Farmer TTL Cache, max 1000)")]
        ROUTES["Routes: settings, dashboard, labourers, fields, entries, payments, reports"]
        APP --> AUTH --> ROUTES
        ROUTES <--> CACHE
    end

    subgraph Database["Cloud Database (Supabase PostgreSQL)"]
        POOL["db.js (pg.Pool max 15, SSL)"]
        PG[("Tables: farmers, labourers, fields, picking_entries, payments")]
        POOL --> PG
    end

    API -- "HTTPS + Bearer JWT (Online / Auto-Sync)" --> APP
    ROUTES -- "SQL (farmer_id scoped, soft-delete, idempotent)" --> POOL
    OTA -. "Background OTA Check" .-> GHR
```

---

## Key Features

- **100% Offline-First Field Resilience**
  - All `GET` responses are cached per farmer (`kh_cache_<farmerId>_*`) for **0 ms** screen loads.
  - All writes (`POST`, `PUT`, `DELETE`) queue into `kh_sync_queue_<farmerId>` when offline or on 5s timeout, update local state optimistically, and sync automatically in FIFO order on app mount, `online` event, and every 30 seconds.
  - Idempotent `client_tx_id` (`crypto.randomUUID()`) prevents duplicate entries or payments during retries.
- **Inline Bag Addition (`+`) & Quick Multi-Entry**
  - Enter multiple cotton bundles/peras directly in the weight box (e.g. `12.5 + 8 + 14.2`) or use the **`+ Add Bag (+)`** and **`Clear`** chips in both **Single Entry** and **Quick Multi-Entry**.
- **Per-Worker Detail Analysis**
  - Tap any worker in the **Workers** tab to view total picked `kg`, earned `₹`, paid `₹`, pending balance `₹`, and **per-day grouped entries** with inline **Edit** and **Delete**.
- **Multilingual (EN / HI / MR) + Name Transliteration**
  - Language-first onboarding in **English**, **हिन्दी (Hindi)**, and **मराठी (Marathi)** with automatic Devanagari transliteration for farm and worker names.
- **Farmer-Friendly Mobile UI**
  - Fixed glassmorphic top & bottom navbars with local Indian farming icons (Tractor, Cotton Crop, Hand & Coins, Farmer with Pagdi, Khata Ledger), custom bottom-sheet pickers with search, and safe-area Android notch handling.
- **Self-Hosted OTA Live Updates**
  - Native Android APK loads local `dist/` in 0 ms and checks GitHub Releases (`ota-latest/version.json`) in the background when online, staging updates for the next app restart.

---

## Sample Farmer Workflow

1. **Open / Install App**
   - Install the Android APK (or tap **Add to Home Screen** in mobile Chrome).
2. **Select Language**
   - First-time users choose **English**, **हिन्दी**, or **मराठी** (1-tap language pills are also always available on the Auth screen).
3. **Register or Login**
   - **New Farmer:** Enter **Farmer Name** (compulsory), **unique 10-digit Mobile Number**, and a **4-digit PIN**.
   - **Returning Farmer:** Enter **Mobile Number** + **4-digit PIN** to go directly to your ledger.
4. **2-Step Setup Wizard (First Registration)**
   - **Step 1 — Farm:** Add at least one cotton field (e.g., *East Plot*, *5 acres*).
   - **Step 2 — Workers:** Add at least one labourer (e.g., *Ramesh Patil*).
   - Tap **Open My Ledger** to enter the Dashboard.
5. **Daily Ledger Operations (Online or Zero-Signal)**
   - **Home:** View today's picking (`kg` & `₹`), total cotton, earnings, payments made, pending balance, field totals, and today's entries.
   - **Weighing:** Record single or bulk weights with inline `+` bag totals; earnings calculate automatically (`weight × rate`).
   - **Payment:** Record full or partial payments (`Cash`, `UPI`, `Bank`) and check worker balances.
   - **Workers:** Search workers, tap any worker for per-day entry analysis (edit/delete), or add/edit workers and cotton fields.
   - **Ledger (Reports):** View Daily, Weekly, and Monthly summaries by worker, field, and day.

---

## Project Structure

```text
Krushi Hishob/
├── README.md
├── .gitignore
├── .github/
│   └── workflows/
│       └── build_android.yaml        ← GitHub Actions: OTA zip + signed release APK
├── backend/
│   ├── server.js                     ← Entry point (port 8000)
│   ├── package.json
│   ├── .env.example                  ← DATABASE_URL, JWT_SECRET, PORT
│   ├── supabase_schema.sql           ← PostgreSQL schema & indexes reference
│   └── src/
│       ├── db.js                     ← Supabase pg.Pool (max 15) + auto-schema + helpers
│       ├── auth.js                   ← HS256 JWT sign/verify + requireAuth middleware
│       ├── cache.js                  ← Per-farmer TTL cache (1000-entry cap)
│       ├── app.js                    ← Express app, 50kb JSON limit, 120 req/min limiter
│       └── routes/
│           ├── settings.js           ← /register, /login, / (rate), /rate
│           ├── dashboard.js
│           ├── labourers.js
│           ├── fields.js
│           ├── entries.js            ← Idempotent POST/bulk + soft-delete
│           ├── payments.js           ← Idempotent POST + soft-delete
│           └── reports.js
└── frontend/
    ├── index.html                    ← viewport-fit=cover + PWA meta
    ├── package.json
    ├── capacitor.config.json         ← Capacitor + CapacitorUpdater (autoUpdate: false)
    ├── vercel.json                   ← SPA rewrite config
    ├── vite.config.js                ← Dev proxy /api → localhost:8000
    ├── android/                      ← Native Capacitor Android project (signed release config)
    ├── public/
    │   ├── logo.jpg
    │   ├── icon-192.png
    │   ├── icon-512.png
    │   ├── manifest.webmanifest
    │   └── sw.js
    └── src/
        ├── main.jsx                  ← Service worker registration
        ├── App.jsx                   ← Flow routing, sync engine, status pill, fixed navbars
        ├── api.js                    ← Offline-first SWR cache, FIFO queue, client_tx_id
        ├── otaUpdater.js             ← Self-hosted Capgo OTA updater + getOtaVersion()
        ├── i18n.js                   ← EN / HI / MR translations
        ├── transliterate.js          ← Phonetic Devanagari transliteration
        ├── index.css
        ├── components/
        │   ├── LanguageSelectScreen.jsx
        │   ├── AuthScreen.jsx
        │   ├── OnboardingWizard.jsx
        │   ├── WorkerDetailModal.jsx
        │   ├── SelectModal.jsx
        │   ├── ConfirmModal.jsx
        │   ├── CottonLogo.jsx
        │   └── FarmNavIcons.jsx
        └── pages/
            ├── DashboardPage.jsx
            ├── PickPage.jsx
            ├── PayPage.jsx
            ├── PeoplePage.jsx
            ├── ReportsPage.jsx
            └── PrivacyPolicyPage.jsx
```

---

## Local Development

### 1. Backend (`port 8000`)
```bash
cd backend
npm install
```
Create `backend/.env` from `.env.example`:
```env
DATABASE_URL="postgresql://postgres.<project-ref>:<encoded-password>@aws-0-<region>.pooler.supabase.com:6543/postgres"
JWT_SECRET="your-strong-secret"
PORT=8000
```
> If your database password contains special characters like `@` or `#`, URL-encode them (`@` → `%40`, `#` → `%23`) and wrap `DATABASE_URL` in quotes.

Start the backend (tables, indexes, and columns auto-initialize in Supabase on startup):
```bash
node server.js
```

### 2. Frontend (`port 5173`)
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**.

---

## API Reference

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | Public | API status |
| GET | `/api/health` | Public | Health check |
| POST | `/api/settings/register` | Public | Register farmer (compulsory `name`, unique `phone`, 4-digit `pin`) |
| POST | `/api/settings/login` | Public | Login farmer (`phone` + `pin`), returns JWT |
| GET | `/api/settings` | JWT | Get current `₹/kg` rate |
| PUT | `/api/settings/rate` | JWT | Update `₹/kg` rate |
| GET | `/api/dashboard` | JWT | Today's stats, field totals, today's entries, recent payments |
| GET/POST/PUT/DELETE | `/api/labourers` | JWT | Manage labourers (soft-delete) |
| GET/POST/PUT/DELETE | `/api/fields` | JWT | Manage cotton fields (soft-delete) |
| GET/POST/PUT/DELETE | `/api/entries` | JWT | Picking entries (idempotent `POST` via `client_tx_id`, soft-delete) |
| POST | `/api/entries/bulk` | JWT | Bulk picking entries (idempotent via `client_tx_id`) |
| GET/POST/DELETE | `/api/payments` | JWT | Payment records (idempotent `POST` via `client_tx_id`, soft-delete) |
| GET | `/api/reports?period=daily\|weekly\|monthly&ref_date=YYYY-MM-DD` | JWT | Daily / weekly / monthly reports |

---

## Deployment & Android APK / OTA

1. **Supabase**: Create a PostgreSQL project and copy the Session Pooler `DATABASE_URL`.
2. **Backend (Render)**: Deploy `backend/` (`npm install`, start: `node server.js`) with `DATABASE_URL`, `JWT_SECRET`, and `NODE_ENV=production`.
3. **Frontend (Vercel)**: Deploy `frontend/` (Framework: `Vite`, Output: `dist`) with `VITE_API_URL=https://<your-render-service>.onrender.com`.
4. **Android Release APK & OTA (GitHub Actions)**:
   - Configure repository secrets: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.
   - Pushes to `frontend/**` on `main` automatically publish an OTA bundle (`dist.zip` + `version.json`) under tag `ota-latest`.
   - Triggering **Build KrushiHishob OTA & APK** manually (or modifying `frontend/android/`) builds and uploads the signed `KrushiHishob-Release-APK` (`app-release.apk`).
