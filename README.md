# KrushiHishob 🌿 — Cotton Picking & Payment Ledger

A mobile-first Progressive Web App (PWA) for Indian cotton farmers to manage cotton-picking labourers, daily weights, rates, and payments — no physical notebook needed.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | **Node.js + Express** |
| Database | **Supabase PostgreSQL** (`pg`) |
| Caching | **Per-farmer in-memory TTL cache** (`60s` TTL, auto-invalidated on writes) |
| Auth & Security | **HS256 JWT** (`Authorization: Bearer` + `HttpOnly` cookie) + strict `farmer_id` isolation |
| Frontend | **React 18 + Vite** (Installable **PWA**) |

---

## Sample Farmer Workflow

1. **Open or Install App**
   - Open the web app in mobile Chrome (or tap **Add to Home Screen / Install App** to install as a standalone app with the **KrushiHishob** icon).
2. **Choose Language**
   - First-time users pick **English**, **हिन्दी (Hindi)**, or **मराठी (Marathi)** on the welcome screen.
   - Farm and worker names automatically transliterate into Devanagari when Hindi or Marathi is selected.
3. **Register / Login**
   - **New Farmer (Register):** Enter **Farmer Name** (compulsory), **unique 10-digit Mobile Number**, and a **4-digit PIN**.
   - **Returning Farmer (Login):** Enter your **Mobile Number** and **4-digit PIN** to jump straight to your ledger.
   - A prominent 1-tap language switcher (`English | हिन्दी | मराठी`) is also available right at the top of the auth screen.
4. **2-Step Setup Wizard (First Registration)**
   - **Step 1 — Add Farm:** Add at least one cotton field (e.g. *North Plot*, *5 acres*).
   - **Step 2 — Add Workers:** Add at least one labourer (e.g. *Ramesh Bhai*).
   - Tap **Open My Ledger** to enter the Dashboard.
5. **Daily Operations**
   - **Home (Tractor icon):** View today's picking (`kg` & `₹`), total cotton, total earnings, payments made, pending balance, field totals, and recent activity.
   - **Weighing (Cotton crop icon):** Record single or bulk (all workers at once) daily cotton weights. Earnings auto-calculate from the common `₹/kg` rate.
   - **Payment (Hand & coins icon):** Record full or partial payments (`Cash`, `UPI`, `Bank`) and view each worker's pending balance.
   - **Workers (Farmer icon):** Search, add, edit, or manage workers and cotton fields.
   - **Ledger / Reports (Notebook icon):** View Daily, Weekly, and Monthly summaries by worker, field, and day.

---

## Quick Start (Local Development)

### 1. Backend (`port 8000`)
```bash
cd backend
npm install
```
Create `backend/.env` (copy `.env.example`) and add your Supabase PostgreSQL connection string:
```env
DATABASE_URL="postgresql://postgres.<project-ref>:<encoded-password>@aws-0-<region>.pooler.supabase.com:6543/postgres"
JWT_SECRET="your-secret-key"
PORT=8000
```
> If your database password contains special characters like `@` or `#`, URL-encode them (`@` → `%40`, `#` → `%23`) and wrap the URL in double quotes.

Start the backend:
```bash
node server.js
```
*(Tables are auto-created in Supabase PostgreSQL on startup. [`supabase_schema.sql`](backend/supabase_schema.sql) is also included for reference.)*

### 2. Frontend (`port 5173`)
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.

---

## Features

- **Language-First Experience** — English · हिन्दी · मराठी, with automatic Devanagari name transliteration
- **Strict Farmer Isolation** — Unique mobile number per farmer, compulsory farmer name, JWT-verified requests, and `farmer_id`-scoped queries
- **Fast Caching** — Per-farmer in-memory cache (`X-Cache: HIT/MISS`) with instant invalidation on any create/update/delete
- **Mobile-First Glassmorphic UI** — Fixed emerald glassmorphic top & bottom navbars with Indian local-farming icons, custom bottom-sheet pickers (with search), and custom confirmation modals
- **PWA Support** — Installable on Android & iOS via [`manifest.webmanifest`](frontend/public/manifest.webmanifest) and [`sw.js`](frontend/public/sw.js)

---

## Project Structure

```text
Krushi Hishob/
├── README.md
├── .gitignore
├── backend/
│   ├── server.js               ← Entry point (port 8000)
│   ├── package.json
│   ├── .env.example            ← DATABASE_URL & PORT template
│   ├── supabase_schema.sql     ← PostgreSQL schema reference
│   └── src/
│       ├── db.js               ← Supabase pg Pool + async query helpers
│       ├── auth.js             ← HS256 JWT signing, verification & requireAuth
│       ├── cache.js            ← Per-farmer in-memory TTL cache
│       ├── app.js              ← Express app + CORS + route mounting
│       └── routes/
│           ├── settings.js     ← /register, /login, /rate
│           ├── dashboard.js
│           ├── labourers.js
│           ├── fields.js
│           ├── entries.js
│           ├── payments.js
│           └── reports.js
└── frontend/
    ├── index.html
    ├── vercel.json             ← SPA rewrite config for Vercel
    ├── vite.config.js          ← Proxies /api → localhost:8000 in dev
    ├── public/
    │   ├── logo.jpg            ← Krushi Hishob emblem
    │   ├── icon-192.png        ← PWA icon (192x192)
    │   ├── icon-512.png        ← PWA icon (512x512)
    │   ├── manifest.webmanifest
    │   └── sw.js               ← Service worker
    └── src/
        ├── main.jsx            ← Registers service worker in production
        ├── App.jsx             ← Flow routing + fixed navbars + modals
        ├── api.js              ← Sends JWT Bearer token & handles VITE_API_URL
        ├── i18n.js             ← EN / HI / MR translations
        ├── transliterate.js    ← Phonetic Devanagari transliteration
        ├── index.css
        ├── components/
        │   ├── LanguageSelectScreen.jsx
        │   ├── AuthScreen.jsx
        │   ├── OnboardingWizard.jsx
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

## API Reference

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | Public | API status |
| GET | `/api/health` | Public | Health check |
| POST | `/api/settings/register` | Public | Register farmer (compulsory `name`, unique `phone`, 4-digit `pin`) |
| POST | `/api/settings/login` | Public | Login farmer (`phone` + `pin`), returns JWT |
| GET | `/api/settings` | JWT | Get current `₹/kg` rate |
| PUT | `/api/settings/rate` | JWT | Update `₹/kg` rate |
| GET | `/api/dashboard` | JWT | Today's stats, totals, and recent activity |
| GET/POST/PUT/DELETE | `/api/labourers` | JWT | Manage labourers |
| GET/POST/PUT/DELETE | `/api/fields` | JWT | Manage cotton fields |
| GET/POST/PUT/DELETE | `/api/entries` | JWT | Daily picking records |
| POST | `/api/entries/bulk` | JWT | Record multiple labourers at once |
| GET/POST/DELETE | `/api/payments` | JWT | Payment records |
| GET | `/api/reports?period=daily\|weekly\|monthly&ref_date=YYYY-MM-DD` | JWT | Daily / weekly / monthly reports |

---

## Deployment (Vercel + Render + Supabase)

1. **Supabase:** Create a project and copy the Session Pooler `DATABASE_URL`.
2. **Backend (Render):** Deploy `backend/` as a Web Service (`npm install`, start: `node server.js`) with `DATABASE_URL`, `JWT_SECRET`, and `NODE_ENV=production` in Environment Variables.
3. **Frontend (Vercel):** Deploy `frontend/` (Framework: `Vite`, Output: `dist`) with `VITE_API_URL=https://<your-render-service>.onrender.com`.
