import React, { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Check, X, Users, MapPin, Search, ChevronRight } from "lucide-react";
import { api } from "../api";
import { getOtaVersion } from "../otaUpdater";
import { formatINR, formatKg } from "../i18n";
import { localizeName } from "../transliterate";
import WorkerDetailModal from "../components/WorkerDetailModal";

export default function PeoplePage({ labourers, fields, entries = [], t, lang, onSaved, onNotify }) {
  const [tab, setTab] = useState("labourers"); // labourers | fields

  // Labourer form / modal state
  const [labourerModalOpen, setLabourerModalOpen] = useState(false);
  const [lName, setLName] = useState("");
  const [lPhone, setLPhone] = useState("");
  const [editingLabourer, setEditingLabourer] = useState(null);
  const [selectedWorkerId, setSelectedWorkerId] = useState(null);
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

  // Field form / modal state
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [fName, setFName] = useState("");
  const [fArea, setFArea] = useState("");
  const [editingField, setEditingField] = useState(null);

  const [submitting, setSubmitting] = useState(false);

  function openAddLabourer() {
    setEditingLabourer(null);
    setLName("");
    setLPhone("");
    setLabourerModalOpen(true);
  }

  function openEditLabourer(l) {
    setEditingLabourer(l);
    setLName(l.name);
    setLPhone(l.phone || "");
    setLabourerModalOpen(true);
  }

  function openAddField() {
    setEditingField(null);
    setFName("");
    setFArea("");
    setFieldModalOpen(true);
  }

  function openEditField(f) {
    setEditingField(f);
    setFName(f.name);
    setFArea(f.area_acres ? String(f.area_acres) : "");
    setFieldModalOpen(true);
  }

  async function handleLabourerSubmit(e) {
    e.preventDefault();
    if (!lName.trim()) return;
    setSubmitting(true);
    try {
      let res;
      if (editingLabourer) {
        res = await api.updateLabourer(editingLabourer.id, {
          name: lName.trim(),
          phone: lPhone.trim(),
        });
      } else {
        res = await api.createLabourer({ name: lName.trim(), phone: lPhone.trim() });
      }
      setLName("");
      setLPhone("");
      setEditingLabourer(null);
      setLabourerModalOpen(false);
      if (res?.offline) onNotify(t.savedOfflineToast);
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
      const res = await api.deleteLabourer(id);
      if (res?.offline) onNotify(t.savedOfflineToast);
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
      let res;
      if (editingField) {
        res = await api.updateField(editingField.id, {
          name: fName.trim(),
          area_acres: area,
        });
      } else {
        res = await api.createField({ name: fName.trim(), area_acres: area });
      }
      setFName("");
      setFArea("");
      setEditingField(null);
      setFieldModalOpen(false);
      if (res?.offline) onNotify(t.savedOfflineToast);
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
      const res = await api.deleteField(id);
      if (res?.offline) onNotify(t.savedOfflineToast);
      await onSaved();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">{t.peopleTitle}</h1>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={tab === "labourers" ? openAddLabourer : openAddField}
        >
          <Plus size={18} />
          <span>{tab === "labourers" ? t.addLabourer : t.addField}</span>
        </button>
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
              <button type="button" className="btn btn-primary btn-sm" onClick={openAddLabourer}>
                <Plus size={18} />
                <span>{t.addLabourer}</span>
              </button>
            </div>
          ) : filteredLabourers.length === 0 ? (
            <div className="empty-state">
              <p>{t.noMatchingLabourers}</p>
            </div>
          ) : (
            <div className="list">
              {filteredLabourers.map((l) => (
                <div
                  key={l.id}
                  className="list-item list-item-clickable"
                  onClick={() => setSelectedWorkerId(l.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedWorkerId(l.id);
                    }
                  }}
                >
                  <div className="list-item-main">
                    <div className="list-item-title">
                      <span>{localizeName(l.name, lang)}</span>
                      <ChevronRight size={16} color="var(--text-light)" />
                    </div>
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
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditLabourer(l);
                    }}
                    title={t.edit}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost touch-target"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteLabourer(l.id);
                    }}
                    title={t.delete}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="card">
          {fields.length === 0 ? (
            <div className="empty-state">
              <p>{t.noFieldsYet}</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={openAddField}>
                <Plus size={18} />
                <span>{t.addField}</span>
              </button>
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
                    onClick={() => openEditField(f)}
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
      )}

      {/* Add / Edit Labourer Modal */}
      {labourerModalOpen && (
        <div className="modal-backdrop picker-backdrop" onClick={() => setLabourerModalOpen(false)}>
          <div className="picker-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="picker-sheet-header">
              <h3 className="picker-sheet-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Users size={19} color="#196338" />
                <span>{editingLabourer ? t.editLabourer : t.addLabourer}</span>
              </h3>
              <button
                type="button"
                className="picker-close-btn"
                onClick={() => setLabourerModalOpen(false)}
                aria-label={t.cancel}
              >
                <X size={20} />
              </button>
            </div>

            <form className="form-grid" onSubmit={handleLabourerSubmit}>
              <div className="field-group">
                <label className="field-label">{t.labourerName}</label>
                <input
                  type="text"
                  className="input"
                  value={lName}
                  onChange={(e) => setLName(e.target.value)}
                  placeholder="e.g. Ramesh Patil"
                  autoFocus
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
                  inputMode="numeric"
                />
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => setLabourerModalOpen(false)}
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={submitting || !lName.trim()}
                >
                  {editingLabourer ? <Check size={20} /> : <Plus size={20} />}
                  <span>{editingLabourer ? t.save : t.addLabourer}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Cotton Field Modal */}
      {fieldModalOpen && (
        <div className="modal-backdrop picker-backdrop" onClick={() => setFieldModalOpen(false)}>
          <div className="picker-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="picker-sheet-header">
              <h3 className="picker-sheet-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <MapPin size={19} color="#196338" />
                <span>{editingField ? t.editField : t.addField}</span>
              </h3>
              <button
                type="button"
                className="picker-close-btn"
                onClick={() => setFieldModalOpen(false)}
                aria-label={t.cancel}
              >
                <X size={20} />
              </button>
            </div>

            <form className="form-grid" onSubmit={handleFieldSubmit}>
              <div className="field-group">
                <label className="field-label">{t.fieldName}</label>
                <input
                  type="text"
                  className="input"
                  value={fName}
                  onChange={(e) => setFName(e.target.value)}
                  placeholder="e.g. East Plot"
                  autoFocus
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
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => setFieldModalOpen(false)}
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={submitting || !fName.trim()}
                >
                  {editingField ? <Check size={20} /> : <Plus size={20} />}
                  <span>{editingField ? t.save : t.addField}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedWorkerId && (
        <WorkerDetailModal
          worker={labourers.find((l) => l.id === selectedWorkerId) || null}
          fields={fields}
          initialEntries={entries.filter((e) => Number(e.labourer_id) === Number(selectedWorkerId))}
          t={t}
          lang={lang}
          onClose={() => setSelectedWorkerId(null)}
          onChanged={onSaved}
          onNotify={onNotify}
        />
      )}

      <div
        style={{
          textAlign: "center",
          fontSize: "0.75rem",
          color: "var(--text-light)",
          marginTop: 18,
          marginBottom: 8,
          fontWeight: 600,
        }}
      >
        Version: {getOtaVersion()}
      </div>
    </div>
  );
}
