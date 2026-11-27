# Krushi Hishob 🌿 — Cotton Picking & Payment Ledger

A mobile-first web application for Indian cotton farmers to manage labourer picking and payments — no notebook needed.

---

## Stack
| Layer | Technology |
|---|---|
| Backend | **Node.js + Express** |
| Database | **SQLite** (via `sql.js` — pure JS, no compiler needed) |
| Frontend | **React 18 + Vite** |

---

## First-Time Setup & Login

> Each farmer's data is completely isolated — no data is ever shared between farmers.

1. **Register** — Enter your **10-digit mobile number** and choose a **4-digit password/PIN**. Optionally enter your name.
2. **Login** — On subsequent visits, enter the same mobile number + 4-digit PIN.
3. **Logout** — Tap the logout button (top-right of the header) to switch accounts.

---

## Quick Start (Windows)

**Backend** (port 8000):
```bash
cd backend
npm install       # first time only
node server.js
```

**Frontend** (port 5173):
```bash
cd frontend
npm install       # first time only
npm run dev
```

Then open **http://localhost:5173** in your browser.

---

## Features
- **Farmer Auth** — 10-digit mobile + 4-digit PIN per farmer, fully isolated data
- **Dashboard** — today's cotton picked, total earnings, pending balance
- **Daily Cotton Entry** — single or bulk (all labourers at once)
- **Auto-calculate** earnings (weight × rate per kg)
- **Payment tracking** — full or partial payments, cash/UPI/bank
- **Labourer & Field management** with search/filter
- **Daily / Weekly / Monthly reports**
- **Language switching** — English · हिन्दी · मराठी
- **Mobile-first** — works on all screen sizes (320 px and up)

---

## Project Structure

```
Janvi/
├── README.md
├── backend/
│   ├── server.js           ← Entry point (port 8000)
│   ├── package.json
│   ├── cottonhishob.db     ← SQLite DB (auto-created on first run)
│   └── src/
│       ├── db.js           ← sql.js wrapper + schema + migration guard
│       ├── app.js          ← Express app + route mounting
│       └── routes/
│           ├── settings.js ← /register  /login  /rate
│           ├── dashboard.js
│           ├── labourers.js
│           ├── fields.js
│           ├── entries.js
│           ├── payments.js
│           └── reports.js
└── frontend/
    ├── index.html
    ├── vite.config.js      ← Proxies /api → localhost:8000
    └── src/
        ├── App.jsx
        ├── api.js          ← Sends X-Farmer-Id header on every request
        ├── i18n.js         ← EN / HI / MR translations
        ├── transliterate.js← Phonetic transliteration for Devanagari
        ├── index.css
        ├── components/
        │   ├── AuthScreen.jsx  ← Register / Login screen
        │   └── CottonLogo.jsx  ← SVG cotton boll logo
        └── pages/
            ├── DashboardPage.jsx
            ├── PickPage.jsx
            ├── PayPage.jsx
            ├── PeoplePage.jsx
            └── ReportsPage.jsx
```

---

## API Reference

| Method | Path | Description |
|---|---|---|
| POST | `/api/settings/register` | Register farmer (phone + PIN + name) |
| POST | `/api/settings/login` | Login farmer (phone + PIN) |
| GET | `/api/settings` | Get current ₹/kg rate |
| PUT | `/api/settings/rate` | Update ₹/kg rate |
| GET | `/api/health` | Health check |
| GET | `/api/dashboard` | Today's stats + recent activity |
| GET/POST/PUT/DELETE | `/api/labourers` | Manage labourers |
| GET/POST/PUT/DELETE | `/api/fields` | Manage cotton fields |
| GET/POST/PUT/DELETE | `/api/entries` | Daily picking records |
| POST | `/api/entries/bulk` | Record all labourers at once |
| GET/POST/DELETE | `/api/payments` | Payment records |
| GET | `/api/reports?period=daily\|weekly\|monthly&ref_date=YYYY-MM-DD` | Reports |

> All routes (except /register, /login, /health) require the `X-Farmer-Id` header.

---

## Mobile Layout

The app is designed mobile-first with:
- **320 px** minimum support (small budget Android phones)
- Fixed bottom navigation bar (5 tabs)
- Safe-area insets for iPhone notch / home bar
- `overflow-x: hidden` on all containers — no horizontal scroll
