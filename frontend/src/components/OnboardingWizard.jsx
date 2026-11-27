import React, { useState } from "react";
import { MapPin, Users, ArrowRight, CheckCircle2, Plus } from "lucide-react";
import { api } from "../api";
import CottonLogo from "./CottonLogo";

/** Multi-step setup wizard after first registration:
 *  Step 1: Add at least one cotton farm/field
 *  Step 2: Add at least one labourer
 *  Then → Dashboard
 */
export default function OnboardingWizard({ t, farmer, onComplete }) {
  const [step, setStep] = useState(1); // 1 = farm setup, 2 = labourer setup

  // Farm step state
  const [fieldName, setFieldName] = useState("");
  const [fieldArea, setFieldArea] = useState("");
  const [fields, setFields] = useState([]);
  const [fieldSubmitting, setFieldSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState("");

  // Labourer step state
  const [labName, setLabName] = useState("");
  const [labPhone, setLabPhone] = useState("");
  const [labourers, setLabourers] = useState([]);
  const [labSubmitting, setLabSubmitting] = useState(false);
  const [labError, setLabError] = useState("");

  async function handleAddField(e) {
    e.preventDefault();
    if (!fieldName.trim()) return;
    setFieldSubmitting(true);
    setFieldError("");
    try {
      const area = fieldArea ? parseFloat(fieldArea) : null;
      const created = await api.createField({ name: fieldName.trim(), area_acres: area });
      setFields((prev) => [...prev, created]);
      setFieldName("");
      setFieldArea("");
    } catch (err) {
      setFieldError(err.message || t.errorGeneric);
    } finally {
      setFieldSubmitting(false);
    }
  }

  async function handleAddLabourer(e) {
    e.preventDefault();
    if (!labName.trim()) return;
    setLabSubmitting(true);
    setLabError("");
    try {
      const created = await api.createLabourer({ name: labName.trim(), phone: labPhone.trim() });
      setLabourers((prev) => [...prev, created]);
      setLabName("");
      setLabPhone("");
    } catch (err) {
      setLabError(err.message || t.errorGeneric);
    } finally {
      setLabSubmitting(false);
    }
  }

  const greeting = farmer?.name && farmer.name !== "Farmer"
    ? (t.hi ? `${farmer.name}` : farmer.name)
    : null;

  return (
    <div className="onboard-screen">
      <div className="onboard-inner">
        {/* Header */}
        <div className="onboard-header">
          <div className="onboard-logo">
            <CottonLogo size={36} />
          </div>
          <div className="onboard-header-text">
            <h2 className="onboard-welcome">
              {greeting ? `🙏 ${t.welcomeMsg || "Welcome"}, ${greeting}!` : `🙏 ${t.welcomeMsg || "Welcome"}!`}
            </h2>
            <p className="onboard-welcome-sub">{t.onboardSubtitle || "Let's set up your ledger in 2 quick steps"}</p>
          </div>
        </div>

        {/* Step indicator */}
        <div className="onboard-steps-bar">
          <div className={`onboard-step-dot ${step >= 1 ? "active" : ""} ${step > 1 ? "done" : ""}`}>
            {step > 1 ? <CheckCircle2 size={14} /> : <MapPin size={14} />}
            <span>{t.onboardStep1Label || "Farm"}</span>
          </div>
          <div className="onboard-step-line" />
          <div className={`onboard-step-dot ${step >= 2 ? "active" : ""}`}>
            <Users size={14} />
            <span>{t.onboardStep2Label || "Workers"}</span>
          </div>
        </div>

        {/* ── STEP 1: Add Farm/Field ── */}
        {step === 1 && (
          <div className="onboard-step-content">
            <div className="onboard-step-icon-wrap" style={{ background: "#eaf6ee" }}>
              <MapPin size={30} color="#196338" />
            </div>
            <h3 className="onboard-step-title">{t.onboardStep1Title || "Add Your Cotton Farm"}</h3>
            <p className="onboard-step-desc">{t.onboardStep1Desc || "What is your farm or field called? (e.g. North Field, Rampur Farm)"}</p>

            {fieldError && (
              <div className="auth-error-msg" style={{ marginBottom: 10 }}>⚠️ {fieldError}</div>
            )}

            <form className="form-grid" onSubmit={handleAddField} style={{ marginBottom: 14 }}>
              <div className="field-group">
                <label className="field-label">{t.fieldName || "Farm / Field Name"}</label>
                <input
                  type="text"
                  className="input"
                  placeholder={t.fieldNamePlaceholder || "e.g. North Plot, Rampur Farm"}
                  value={fieldName}
                  onChange={(e) => setFieldName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="field-group">
                <label className="field-label">{t.areaAcres || "Area in Acres (optional)"}</label>
                <input
                  type="number"
                  className="input"
                  placeholder="5"
                  step="0.5"
                  min="0"
                  value={fieldArea}
                  onChange={(e) => setFieldArea(e.target.value)}
                  inputMode="decimal"
                />
              </div>
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={fieldSubmitting || !fieldName.trim()}
                style={{ gap: 8 }}
              >
                <Plus size={18} />
                {t.addField || "Add Farm"}
              </button>
            </form>

            {/* Added farms list */}
            {fields.length > 0 && (
              <div className="onboard-added-list">
                {fields.map((f, i) => (
                  <div key={i} className="onboard-added-item">
                    <MapPin size={15} color="#196338" />
                    <span>{f.name}</span>
                    {f.area_acres ? <span className="onboard-item-sub">{f.area_acres} acres</span> : null}
                    <CheckCircle2 size={15} color="#16a34a" style={{ marginLeft: "auto" }} />
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary btn-full"
              style={{ marginTop: 16 }}
              disabled={fields.length === 0}
              onClick={() => setStep(2)}
            >
              {t.nextStep || "Next: Add Workers"}
              <ArrowRight size={18} />
            </button>

            {fields.length === 0 && (
              <p className="onboard-skip-hint">{t.onboardNeedOne || "Add at least one farm to continue"}</p>
            )}
          </div>
        )}

        {/* ── STEP 2: Add Labourers ── */}
        {step === 2 && (
          <div className="onboard-step-content">
            <div className="onboard-step-icon-wrap" style={{ background: "#fef3c7" }}>
              <Users size={30} color="#b45309" />
            </div>
            <h3 className="onboard-step-title">{t.onboardStep2Title || "Add Cotton Workers"}</h3>
            <p className="onboard-step-desc">{t.onboardStep2Desc || "Who picks cotton on your farm? Add their names here."}</p>

            {labError && (
              <div className="auth-error-msg" style={{ marginBottom: 10 }}>⚠️ {labError}</div>
            )}

            <form className="form-grid" onSubmit={handleAddLabourer} style={{ marginBottom: 14 }}>
              <div className="field-group">
                <label className="field-label">{t.labourerName || "Worker Name"}</label>
                <input
                  type="text"
                  className="input"
                  placeholder={t.labourerNamePlaceholder || "e.g. Ramesh Bhai, Sita Bai"}
                  value={labName}
                  onChange={(e) => setLabName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="field-group">
                <label className="field-label">{t.phoneOptional || "Phone Number (optional)"}</label>
                <input
                  type="tel"
                  className="input"
                  placeholder="9876543210"
                  value={labPhone}
                  onChange={(e) => setLabPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  inputMode="numeric"
                />
              </div>
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={labSubmitting || !labName.trim()}
                style={{ gap: 8 }}
              >
                <Plus size={18} />
                {t.addLabourer || "Add Worker"}
              </button>
            </form>

            {/* Added labourers list */}
            {labourers.length > 0 && (
              <div className="onboard-added-list">
                {labourers.map((l, i) => (
                  <div key={i} className="onboard-added-item">
                    <Users size={15} color="#b45309" />
                    <span>{l.name}</span>
                    {l.phone ? <span className="onboard-item-sub">{l.phone}</span> : null}
                    <CheckCircle2 size={15} color="#16a34a" style={{ marginLeft: "auto" }} />
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ flex: "0 0 auto", minWidth: 90 }}
                onClick={() => setStep(1)}
              >
                ← {t.back || "Back"}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={labourers.length === 0}
                onClick={onComplete}
              >
                {t.goToDashboard || "Go to Dashboard"} 🎉
              </button>
            </div>

            {labourers.length === 0 && (
              <p className="onboard-skip-hint">{t.onboardNeedOneLab || "Add at least one worker to continue"}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
