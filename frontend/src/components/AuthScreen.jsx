import React, { useState } from "react";
import { Phone, Lock, User, ArrowRight, CheckCircle2 } from "lucide-react";
import CottonLogo from "./CottonLogo";
import { api } from "../api";
import { LANGUAGES } from "../i18n";

export default function AuthScreen({ t, lang, onLanguageChange, onAuthSuccess }) {
  // mode: "register" (first time page) or "login"
  const [mode, setMode] = useState("register");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanPhone = phone.trim().replace(/\D/g, "");
    const cleanPin = pin.trim();

    if (mode === "register" && !name.trim()) {
      setError(t.nameError || "Please enter farmer name");
      return;
    }
    if (cleanPhone.length < 10) {
      setError(t.phoneError);
      return;
    }
    if (!/^\d{4}$/.test(cleanPin)) {
      setError(t.pinError);
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      let res;
      if (mode === "register") {
        res = await api.register(cleanPhone, cleanPin, name.trim());
      } else {
        res = await api.login(cleanPhone, cleanPin);
      }

      if (res && res.farmer) {
        onAuthSuccess(res.farmer, mode === "register");
      }
    } catch (err) {
      setError(err.message || t.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        {/* Prominent 1-tap Language Switcher right at the top so non-English farmers never get stuck */}
        <div className="auth-lang-pills" role="group" aria-label="Choose Language">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              className={`auth-lang-pill ${lang === l.code ? "active" : ""}`}
              onClick={() => onLanguageChange(l.code)}
            >
              {l.label}
            </button>
          ))}
        </div>

        {/* Brand Header */}
        <div className="auth-brand-header">
          <div className="auth-logo-wrap">
            <CottonLogo size={46} />
          </div>
          <h1 className="auth-app-title">{t.appName}</h1>
          <p className="auth-app-sub">{t.tagline}</p>
        </div>

        {/* Tab switch between Register & Login */}
        <div className="segmented" style={{ marginBottom: 18 }}>
          <button
            type="button"
            className={`segmented-btn ${mode === "register" ? "active" : ""}`}
            onClick={() => {
              setMode("register");
              setError("");
            }}
          >
            {t.registerTitle}
          </button>
          <button
            type="button"
            className={`segmented-btn ${mode === "login" ? "active" : ""}`}
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            {t.loginTitle}
          </button>
        </div>

        <p className="auth-subtitle">
          {mode === "register" ? t.registerSubtitle : t.loginSubtitle}
        </p>

        <form onSubmit={handleSubmit} className="form-grid">
          {/* Mobile Number Input */}
          <div className="field-group">
            <label className="field-label">{t.mobileNumber}</label>
            <div className="input-icon-wrap">
              <Phone size={18} className="input-icon" />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder={t.mobilePlaceholder}
                className="input input-with-icon"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                required
                autoFocus
              />
            </div>
          </div>

          {/* 4-digit Password / PIN Input */}
          <div className="field-group">
            <label className="field-label">{t.pinPassword}</label>
            <div className="input-icon-wrap">
              <Lock size={18} className="input-icon" />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                placeholder={t.pinPlaceholder}
                className="input input-with-icon"
                style={{
                  letterSpacing: pin ? "0.4em" : "normal",
                  fontSize: pin ? "1.4rem" : "1.05rem",
                  fontWeight: 900,
                }}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                required
              />
            </div>
          </div>

          {/* Farmer Name (Compulsory in Registration) */}
          {mode === "register" && (
            <div className="field-group">
              <label className="field-label">{t.farmerNameOptional}</label>
              <div className="input-icon-wrap">
                <User size={18} className="input-icon" />
                <input
                  type="text"
                  placeholder="e.g. Ramesh Patil"
                  className="input input-with-icon"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {error && <div className="auth-error-msg">{error}</div>}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            style={{ marginTop: 8 }}
            disabled={submitting || phone.length < 10 || pin.length !== 4 || (mode === "register" && !name.trim())}
          >
            <span>{mode === "register" ? t.registerBtn : t.loginBtn}</span>
            <ArrowRight size={20} />
          </button>
        </form>

        <div className="auth-toggle-prompt">
          {mode === "register" ? (
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              {t.alreadyRegistered}
            </button>
          ) : (
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              {t.needToRegister}
            </button>
          )}
        </div>
        <div className="auth-privacy-link">
          <a href="/privacy-policy">Privacy Policy</a>
        </div>
      </div>
    </div>
  );
}
