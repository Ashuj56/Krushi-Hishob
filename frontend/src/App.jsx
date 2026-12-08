import React, { useState, useEffect, useCallback } from "react";
import {
  Edit3,
  ChevronDown,
  LogOut,
  // Farmer & local-farming nav icons:
  Tractor,           // Home → farm tractor
  HandCoins,         // Pay → hand giving wages
  NotebookText,      // Reports → Khata / Bahi-Khata ledger
} from "lucide-react";
import { CottonCropIcon, FarmWorkersIcon } from "./components/FarmNavIcons";
import { api, syncOfflineQueue, getOfflineQueueCount, clearSwrCache } from "./api";
import { initOtaUpdater } from "./otaUpdater";
import { LANGUAGES, translations, formatINR } from "./i18n";
import CottonLogo from "./components/CottonLogo";
import LanguageSelectScreen from "./components/LanguageSelectScreen";
import AuthScreen from "./components/AuthScreen";
import OnboardingWizard from "./components/OnboardingWizard";
import SelectModal from "./components/SelectModal";
import ConfirmModal from "./components/ConfirmModal";
import DashboardPage from "./pages/DashboardPage";
import PickPage from "./pages/PickPage";
import PayPage from "./pages/PayPage";
import PeoplePage from "./pages/PeoplePage";
import ReportsPage from "./pages/ReportsPage";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";

function getLocalToday() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// ── App-level flow states ────────────────────────────────────────────────────
// "lang_select"  → user has never chosen a language
// "auth"         → language chosen, not logged in
// "onboarding"   → just registered (new farmer), needs farm + labourer setup
// "app"          → fully set up, main app
// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  if (window.location.pathname.replace(/\/+$/, "") === "/privacy-policy") {
    return <PrivacyPolicyPage />;
  }
  return <AppFlow />;
}

function AppFlow() {
  const [lang, setLang] = useState(() => {
    if (!localStorage.getItem("cottonhishob_lang_chosen")) return null;
    return localStorage.getItem("cottonhishob_lang") || null;
  });
  const [farmer, setFarmer] = useState(() => {
    const saved = localStorage.getItem("cottonhishob_farmer");
    if (saved) { try { return JSON.parse(saved); } catch (_) { } }
    return null;
  });
  const [onboarded, setOnboarded] = useState(
    () => !!localStorage.getItem("cottonhishob_onboarded")
  );

  const [page, setPage] = useState("home");
  const [today] = useState(getLocalToday);

  const [dashboard, setDashboard] = useState(null);
  const [ratePerKg, setRatePerKg] = useState(10);
  const [labourers, setLabourers] = useState([]);
  const [fields, setFields] = useState([]);
  const [entries, setEntries] = useState([]);
  const [payments, setPayments] = useState([]);

  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateInput, setRateInput] = useState("10");
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine !== false : true
  );
  const [offlineQueueCount, setOfflineQueueCount] = useState(() => getOfflineQueueCount());
  const [justSynced, setJustSynced] = useState(false);
  const t = translations[lang || "en"] || translations.en;

  // Run OTA live-update check once on app startup (native Capacitor only)
  useEffect(() => {
    initOtaUpdater(() => {
      showToast("New update downloaded! Restart app to apply.");
    });
  }, [showToast]);

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError });
    setTimeout(() => setToast(null), 2800);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!farmer) return;

    // Stale-While-Revalidate: hydrate immediately from localStorage cache (0ms render)
    const snap = api.getCachedSnapshot(today);
    if (snap.dashboard) {
      setDashboard((prev) => prev || snap.dashboard);
      setRatePerKg(snap.dashboard.rate_per_kg);
      setRateInput(String(snap.dashboard.rate_per_kg));
    }
    if (snap.labourers) setLabourers((prev) => (prev.length ? prev : snap.labourers));
    if (snap.fields) setFields((prev) => (prev.length ? prev : snap.fields));
    if (snap.entries) setEntries((prev) => (prev.length ? prev : snap.entries));
    if (snap.payments) setPayments((prev) => (prev.length ? prev : snap.payments));

    try {
      const [dash, labs, flds, ents, pays] = await Promise.all([
        api.getDashboard(today),
        api.getLabourers(),
        api.getFields(),
        api.getEntries({ limit: 80 }),
        api.getPayments({ limit: 80 }),
      ]);
      setDashboard(dash);
      setRatePerKg(dash.rate_per_kg);
      setRateInput(String(dash.rate_per_kg));
      setLabourers(labs);
      setFields(flds);
      setEntries(ents);
      setPayments(pays);
    } catch (err) {
      // Only alert if we have no cached data at all
      if (!snap.dashboard) {
        showToast(err.message || t.errorGeneric, true);
      }
    }
  }, [today, farmer, showToast, t.errorGeneric]);

  useEffect(() => {
    if (farmer && onboarded) refreshAll();
  }, [farmer, onboarded, refreshAll]);

  // Offline Sync Engine: mount + online event + 30s interval when items remain
  useEffect(() => {
    const updateQueue = () => setOfflineQueueCount(getOfflineQueueCount());

    async function runSync() {
      updateQueue();
      if (!farmer || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
      if (getOfflineQueueCount() === 0) return;
      const { synced, remaining } = await syncOfflineQueue();
      updateQueue();
      if (synced > 0) {
        if (remaining === 0) {
          setJustSynced(true);
          setTimeout(() => setJustSynced(false), 3500);
        }
        showToast(`${t.offlineSyncedToast} (${synced}) ✓`);
        refreshAll();
      }
    }

    function handleOnline() {
      setIsOnline(true);
      runSync();
    }

    function handleOffline() {
      setIsOnline(false);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("kh-queue-changed", updateQueue);

    // 1) Sync on mount if online and queue has pending items
    if (farmer && navigator.onLine !== false && getOfflineQueueCount() > 0) {
      runSync();
    }

    // 2) Sync every 30 seconds if items remain in the queue
    const intervalId = setInterval(() => {
      if (farmer && navigator.onLine !== false && getOfflineQueueCount() > 0) {
        runSync();
      }
    }, 30000);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("kh-queue-changed", updateQueue);
    };
  }, [farmer, refreshAll, showToast, t.offlineSyncedToast]);

  // Optimistic UI updaters so Home/Weighing/Payment reflect changes in 0ms
  const applyOptimisticEntries = useCallback((newRows) => {
    const addedKg = newRows.reduce((s, r) => s + Number(r.weight_kg || 0), 0);
    const addedAmt = newRows.reduce((s, r) => s + Number(r.amount || 0), 0);
    setEntries((prev) => [...newRows, ...prev]);
    setLabourers((prev) =>
      prev.map((l) => {
        const mine = newRows.filter((r) => Number(r.labourer_id) === Number(l.id));
        if (!mine.length) return l;
        const mKg = mine.reduce((s, r) => s + Number(r.weight_kg || 0), 0);
        const mAmt = mine.reduce((s, r) => s + Number(r.amount || 0), 0);
        return {
          ...l,
          total_kg: Math.round((Number(l.total_kg || 0) + mKg) * 100) / 100,
          total_earnings: Math.round((Number(l.total_earnings || 0) + mAmt) * 100) / 100,
          pending_balance: Math.round((Number(l.pending_balance || 0) + mAmt) * 100) / 100,
        };
      })
    );
    setDashboard((prev) => {
      if (!prev) return prev;
      const isToday = newRows.some((r) => r.entry_date === today);
      return {
        ...prev,
        today_kg: isToday ? Math.round((Number(prev.today_kg || 0) + addedKg) * 100) / 100 : prev.today_kg,
        today_earnings: isToday ? Math.round((Number(prev.today_earnings || 0) + addedAmt) * 100) / 100 : prev.today_earnings,
        total_kg: Math.round((Number(prev.total_kg || 0) + addedKg) * 100) / 100,
        total_earnings: Math.round((Number(prev.total_earnings || 0) + addedAmt) * 100) / 100,
        pending_balance: Math.round((Number(prev.pending_balance || 0) + addedAmt) * 100) / 100,
        recent_entries: [...newRows, ...(prev.recent_entries || [])].slice(0, 8),
      };
    });
  }, [today]);

  const applyOptimisticPayment = useCallback((newPay) => {
    const amt = Number(newPay.amount || 0);
    setPayments((prev) => [newPay, ...prev]);
    setLabourers((prev) =>
      prev.map((l) =>
        Number(l.id) === Number(newPay.labourer_id)
          ? {
            ...l,
            total_paid: Math.round((Number(l.total_paid || 0) + amt) * 100) / 100,
            pending_balance: Math.round((Number(l.pending_balance || 0) - amt) * 100) / 100,
          }
          : l
      )
    );
    setDashboard((prev) =>
      prev
        ? {
          ...prev,
          total_paid: Math.round((Number(prev.total_paid || 0) + amt) * 100) / 100,
          pending_balance: Math.round((Number(prev.pending_balance || 0) - amt) * 100) / 100,
          recent_payments: [newPay, ...(prev.recent_payments || [])].slice(0, 5),
        }
        : prev
    );
  }, []);

  // ── Handlers ───────────────────────────────────────────────────────────────

  function handleLanguageSelect(code) {
    setLang(code);
    localStorage.setItem("cottonhishob_lang", code);
    localStorage.setItem("cottonhishob_lang_chosen", "1");
  }

  function handleLanguageChange(nextLang) {
    setLang(nextLang);
    localStorage.setItem("cottonhishob_lang", nextLang);
    localStorage.setItem("cottonhishob_lang_chosen", "1");
  }

  function handleAuthSuccess(authenticatedFarmer, isNewRegistration) {
    localStorage.setItem("cottonhishob_farmer", JSON.stringify(authenticatedFarmer));
    localStorage.setItem("cottonhishob_farmer_id", String(authenticatedFarmer.id));
    setFarmer(authenticatedFarmer);
    if (isNewRegistration) {
      // New farmer → onboarding wizard
      setOnboarded(false);
    } else {
      // Returning farmer → go straight to app
      setOnboarded(true);
      localStorage.setItem("cottonhishob_onboarded", "1");
    }
    showToast(`🌿 ${authenticatedFarmer.name || t.appName || "KrushiHishob"} ✓`);
  }

  function handleOnboardingComplete() {
    localStorage.setItem("cottonhishob_onboarded", "1");
    setOnboarded(true);
    refreshAll();
    showToast(t.goToDashboard || "Opening your ledger! 🎉");
  }

  function handleLogoutConfirm() {
    setLogoutModalOpen(false);
    clearSwrCache();
    localStorage.removeItem("cottonhishob_farmer");
    localStorage.removeItem("cottonhishob_farmer_id");
    localStorage.removeItem("cottonhishob_token");
    localStorage.removeItem("cottonhishob_onboarded");
    setFarmer(null);
    setOnboarded(false);
    setDashboard(null);
    setLabourers([]);
    setFields([]);
    setEntries([]);
    setPayments([]);
    setPage("home");
  }

  async function handleRateSave(e) {
    e.preventDefault();
    const val = parseFloat(rateInput);
    if (Number.isNaN(val) || val < 0) return;
    try {
      const res = await api.updateRate(val);
      setRatePerKg(res.rate_per_kg);
      setRateModalOpen(false);
      showToast(t.saveRate + " ✓");
      await refreshAll();
    } catch (err) {
      showToast(err.message || t.errorGeneric, true);
    }
  }

  // ── Flow routing ───────────────────────────────────────────────────────────

  // 1. No language selected yet
  if (!lang) {
    return <LanguageSelectScreen onSelect={handleLanguageSelect} />;
  }

  // 2. Not authenticated
  if (!farmer) {
    return (
      <AuthScreen
        t={t}
        lang={lang}
        onLanguageChange={handleLanguageChange}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  // 3. New farmer: onboarding wizard
  if (!onboarded) {
    return (
      <>
        {toast && (
          <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.message}</div>
        )}
        <OnboardingWizard
          t={t}
          farmer={farmer}
          onComplete={handleOnboardingComplete}
        />
      </>
    );
  }

  // ── 4. Main App ────────────────────────────────────────────────────────────

  // Local-farming nav items with farmer-recognizable icons
  const navItems = [
    {
      id: "home",
      label: t.navHome || "Home",
      icon: Tractor,
    },
    {
      id: "pick",
      label: t.navPick || "Weighing",
      icon: CottonCropIcon,
    },
    {
      id: "pay",
      label: t.navPay || "Payment",
      icon: HandCoins,
    },
    {
      id: "people",
      label: t.navPeople || "Workers",
      icon: FarmWorkersIcon,
    },
    {
      id: "reports",
      label: t.navReports || "Ledger",
      icon: NotebookText,
    },
  ];

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-inner">
          <div className="brand" onClick={() => setPage("home")} style={{ cursor: "pointer" }}>
            <div className="brand-icon">
              <CottonLogo size={30} />
            </div>
            <div className="brand-text">
              <h1 className="brand-title">{t.appName || "KrushiHishob"}</h1>
              <p className="brand-sub">
                {farmer.phone ? `📱 ${farmer.phone}${farmer.name && farmer.name !== "Farmer" ? ` · ${farmer.name}` : ""}` : (t.tagline || "Cotton Ledger")}
              </p>
            </div>
          </div>

          <div className="header-controls">
            {/* Sync Status Pill */}
            {(!isOnline || offlineQueueCount > 0) ? (
              <span className="sync-pill sync-pill-amber" title={t.offlineQueuedBanner}>
                {t.statusOffline || "Offline"}
                {offlineQueueCount > 0 ? ` (${offlineQueueCount})` : ""}
              </span>
            ) : justSynced ? (
              <span className="sync-pill sync-pill-green">
                {t.statusSynced || "Synced ✓"}
              </span>
            ) : null}

            {/* Rate Pill */}
            <button
              type="button"
              className="rate-pill"
              onClick={() => { setRateInput(String(ratePerKg)); setRateModalOpen(true); }}
              title={t.editRate}
            >
              <span>{formatINR(ratePerKg)}{t.perKg}</span>
              <Edit3 size={11} />
            </button>

            {/* Custom Language Selector Modal (replaces native browser dropdown) */}
            <SelectModal
              value={lang}
              onChange={handleLanguageChange}
              title={t.chooseLanguage || "Choose Language"}
              options={LANGUAGES.map((l) => ({
                value: l.code,
                label: l.label,
                badge: l.short,
              }))}
              renderTrigger={({ onOpen }) => (
                <button
                  type="button"
                  className="lang-pill-btn"
                  onClick={onOpen}
                  aria-label="Language"
                  title={t.chooseLanguage}
                >
                  <span className="lang-code-badge">
                    {(LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]).short}
                  </span>
                  <ChevronDown size={12} style={{ opacity: 0.85 }} />
                </button>
              )}
            />

            {/* Logout */}
            <button
              type="button"
              className="logout-pill"
              onClick={() => setLogoutModalOpen(true)}
              title={t.logout}
              aria-label={t.logout}
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Nav */}
      <nav className="desktop-nav">
        <div className="desktop-nav-inner">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`desktop-nav-btn ${page === item.id ? "active" : ""}`}
                onClick={() => setPage(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {toast && (
        <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.message}</div>
      )}

      {(!isOnline || offlineQueueCount > 0) && (
        <div className="offline-sync-banner" role="status">
          <span>
            📡 {t.offlineQueuedBanner}
            {offlineQueueCount > 0 ? ` (${offlineQueueCount})` : ""}
          </span>
        </div>
      )}

      <main className="main-content">
        {page === "home" && (
          <DashboardPage
            dashboard={dashboard}
            t={t}
            lang={lang}
            onNavigate={setPage}
          />
        )}
        {page === "pick" && (
          <PickPage
            today={today}
            ratePerKg={ratePerKg}
            labourers={labourers}
            fields={fields}
            entries={entries}
            t={t}
            lang={lang}
            onSaved={refreshAll}
            onOptimisticEntries={applyOptimisticEntries}
            onNotify={showToast}
            onNavigate={setPage}
          />
        )}
        {page === "pay" && (
          <PayPage
            today={today}
            labourers={labourers}
            payments={payments}
            t={t}
            lang={lang}
            onSaved={refreshAll}
            onOptimisticPayment={applyOptimisticPayment}
            onNotify={showToast}
            onNavigate={setPage}
          />
        )}
        {page === "people" && (
          <PeoplePage
            labourers={labourers}
            fields={fields}
            entries={entries}
            t={t}
            lang={lang}
            onSaved={refreshAll}
            onNotify={showToast}
          />
        )}
        {page === "reports" && (
          <ReportsPage
            today={today}
            t={t}
            lang={lang}
            onNotify={showToast}
          />
        )}
      </main>

      <footer className="app-footer">
        <a href="/privacy-policy">Privacy Policy</a>
      </footer>

      {/* Mobile Bottom Nav */}
      <nav className="bottom-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-btn ${isActive ? "active" : ""}`}
              onClick={() => setPage(item.id)}
            >
              <div className="bottom-nav-icon-wrap">
                <Icon size={21} strokeWidth={isActive ? 2.5 : 2} />
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Rate Edit Modal */}
      {rateModalOpen && (
        <div className="modal-backdrop" onClick={() => setRateModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 className="card-title" style={{ marginBottom: 6, fontSize: "1.25rem" }}>
              {t.commonRate} ({t.ratePerKg})
            </h2>
            <p style={{ margin: "0 0 16px 0", fontSize: "0.88rem", color: "var(--text-muted)" }}>
              {t.rateHint}
            </p>
            <form onSubmit={handleRateSave} className="form-grid">
              <input
                type="number"
                step="0.5"
                min="0"
                inputMode="decimal"
                className="input"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                autoFocus
                required
              />
              <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => setRateModalOpen(false)}
                >
                  {t.cancel}
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  {t.saveRate}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Logout Confirmation Modal (replaces native browser confirm) */}
      <ConfirmModal
        open={logoutModalOpen}
        title={t.logoutTitle || "Logout?"}
        message={t.logoutConfirmMsg}
        confirmLabel={t.logoutConfirmBtn || t.logout || "Logout"}
        cancelLabel={t.cancel || "Cancel"}
        variant="danger"
        onConfirm={handleLogoutConfirm}
        onCancel={() => setLogoutModalOpen(false)}
      />
    </div>
  );
}
