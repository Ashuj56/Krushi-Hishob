import React, { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Check, X, Users, MapPin, Search } from "lucide-react";
import { api } from "../api";
import { formatINR, formatKg } from "../i18n";
import { localizeName } from "../transliterate";

export default function PeoplePage({ labourers, fields, t, lang, onSaved, onNotify }) {
  const [tab, setTab] = useState("labourers"); // labourers | fields

  // Labourer form state
  const [lName, setLName] = useState("");
  const [lPhone, setLPhone] = useState("");
  const [editingLabourer, setEditingLabourer] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredLabourers = useMemo(() => {
    if (!searchQuery.trim()) return labourers;
    const q = searchQuery.toLowerCase().trim();
    return labourers.filter(
      (l) =>
        (l.name && l.name.toLowerCase().includes(q)) ||
        (l.phone && l.phone.includes(q))
    );
  }, [labourers, searchQuery]);

  // Field form state
  const [fName, setFName] = useState("");
  const [fArea, setFArea] = useState("");
  const [editingField, setEditingField] = useState(null);

  const [submitting, setSubmitting] = useState(false);

  async function handleLabourerSubmit(e) {
    e.preventDefault();
    if (!lName.trim()) return;
    setSubmitting(true);
    try {
      if (editingLabourer) {
        await api.updateLabourer(editingLabourer.id, {
          name: lName.trim(),
          phone: lPhone.trim(),
        });
      } else {
        await api.createLabourer({ name: lName.trim(), phone: lPhone.trim() });
      }
      setLName("");
      setLPhone("");
      setEditingLabourer(null);
      await onSaved();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteLabourer(id) {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await api.deleteLabourer(id);
      await onSaved();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
    }
  }

  async function handleFieldSubmit(e) {
    e.preventDefault();
    if (!fName.trim()) return;
    setSubmitting(true);
    try {
      const area = fArea ? parseFloat(fArea) : null;
      if (editingField) {
        await api.updateField(editingField.id, {
          name: fName.trim(),
          area_acres: area,
        });
      } else {
        await api.createField({ name: fName.trim(), area_acres: area });
      }
      setFName("");
      setFArea("");
      setEditingField(null);
      await onSaved();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteField(id) {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await api.deleteField(id);
      await onSaved();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">{t.peopleTitle}</h1>
      </div>

      <div className="segmented">
        <button
          type="button"
          className={`segmented-btn ${tab === "labourers" ? "active" : ""}`}
          onClick={() => setTab("labourers")}
        >
          {t.labourersTab} ({labourers.length})
        </button>
        <button
          type="button"
          className={`segmented-btn ${tab === "fields" ? "active" : ""}`}
          onClick={() => setTab("fields")}
        >
          {t.fieldsTab} ({fields.length})
        </button>
      </div>

      {tab === "labourers" ? (
        <>
          <form className="card form-grid" onSubmit={handleLabourerSubmit}>
            <div className="card-header" style={{ marginBottom: 2 }}>
              <h2 className="card-title">
                <Users size={19} color="#196338" />
                <span>{editingLabourer ? t.editLabourer : t.addLabourer}</span>
              </h2>
            </div>

            <div className="field-group">
              <label className="field-label">{t.labourerName}</label>
              <input
                type="text"
                className="input"
                value={lName}
                onChange={(e) => setLName(e.target.value)}
                placeholder="e.g. Ramesh Patil"
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">{t.phoneOptional}</label>
              <input
                type="tel"
                className="input"
                value={lPhone}
                onChange={(e) => setLPhone(e.target.value)}
                placeholder="9876543210"
              />
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={submitting || !lName.trim()}
              >
                {editingLabourer ? <Check size={20} /> : <Plus size={20} />}
                <span>{editingLabourer ? t.save : t.addLabourer}</span>
              </button>
              {editingLabourer && (
                <button
                  type="button"
                  className="btn btn-secondary touch-target"
                  onClick={() => {
                    setEditingLabourer(null);
                    setLName("");
                    setLPhone("");
                  }}
                >
                  <X size={20} />
                </button>
              )}
            </div>
          </form>

          <div className="card">
            {labourers.length > 0 && (
              <div className="search-bar-wrap">
                <Search size={18} className="search-icon" />
                <input
                  type="text"
                  className="search-input"
                  placeholder={t.searchLabourers}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            )}

            {labourers.length === 0 ? (
              <div className="empty-state">
                <p>{t.noLabourersYet}</p>
              </div>
            ) : filteredLabourers.length === 0 ? (
              <div className="empty-state">
                <p>{t.noMatchingLabourers}</p>
              </div>
            ) : (
              <div className="list">
                {filteredLabourers.map((l) => (
                  <div key={l.id} className="list-item">
                    <div className="list-item-main">
                      <div className="list-item-title">{localizeName(l.name, lang)}</div>
                      <div className="list-item-sub">
                        {l.phone ? `${l.phone} · ` : ""}
                        {formatKg(l.total_kg)} · {t.balance}:{" "}
                        <span style={{ fontWeight: 750, color: l.pending_balance > 0 ? "var(--accent)" : "var(--primary)" }}>
                          {formatINR(l.pending_balance)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm touch-target"
                      onClick={() => {
                        setEditingLabourer(l);
                        setLName(l.name);
                        setLPhone(l.phone || "");
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      title={t.edit}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost touch-target"
                      onClick={() => handleDeleteLabourer(l.id)}
                      title={t.delete}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <form className="card form-grid" onSubmit={handleFieldSubmit}>
            <div className="card-header" style={{ marginBottom: 2 }}>
              <h2 className="card-title">
                <MapPin size={19} color="#196338" />
                <span>{editingField ? t.editField : t.addField}</span>
              </h2>
            </div>

            <div className="field-group">
              <label className="field-label">{t.fieldName}</label>
              <input
                type="text"
                className="input"
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                placeholder="e.g. East Plot"
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">{t.areaAcres}</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                inputMode="decimal"
                className="input"
                value={fArea}
                onChange={(e) => setFArea(e.target.value)}
                placeholder="e.g. 4.5"
              />
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={submitting || !fName.trim()}
              >
                {editingField ? <Check size={20} /> : <Plus size={20} />}
                <span>{editingField ? t.save : t.addField}</span>
              </button>
              {editingField && (
                <button
                  type="button"
                  className="btn btn-secondary touch-target"
                  onClick={() => {
                    setEditingField(null);
                    setFName("");
                    setFArea("");
                  }}
                >
                  <X size={20} />
                </button>
              )}
            </div>
          </form>

          <div className="card">
            {fields.length === 0 ? (
              <div className="empty-state">
                <p>{t.noFieldsYet}</p>
              </div>
            ) : (
              <div className="list">
                {fields.map((f) => (
                  <div key={f.id} className="list-item">
                    <div className="list-item-main">
                      <div className="list-item-title">{localizeName(f.name, lang)}</div>
                      <div className="list-item-sub">
                        {f.area_acres ? `${f.area_acres} ${t.acres} · ` : ""}
                        {formatKg(f.total_kg)} · {formatINR(f.total_earnings)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm touch-target"
                      onClick={() => {
                        setEditingField(f);
                        setFName(f.name);
                        setFArea(f.area_acres ? String(f.area_acres) : "");
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      title={t.edit}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost touch-target"
                      onClick={() => handleDeleteField(f.id)}
                      title={t.delete}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
