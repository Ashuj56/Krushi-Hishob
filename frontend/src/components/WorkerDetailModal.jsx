import React, { useState, useEffect, useMemo } from "react";
import { X, Calendar, MapPin, Pencil, Trash2, Check, ArrowLeft } from "lucide-react";
import { api } from "../api";
import { formatINR, formatKg } from "../i18n";
import { localizeName } from "../transliterate";
import SelectModal from "./SelectModal";
import ConfirmModal from "./ConfirmModal";

export default function WorkerDetailModal({
  worker,
  fields = [],
  initialEntries = [],
  t,
  lang,
  onClose,
  onChanged,
  onNotify,
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [loading, setLoading] = useState(initialEntries.length === 0);

  // Edit entry state
  const [editingEntry, setEditingEntry] = useState(null);
  const [editDate, setEditDate] = useState("");
  const [editFieldId, setEditFieldId] = useState("");
  const [editWeight, setEditWeight] = useState("");
  const [editRate, setEditRate] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirm state
  const [deletingEntryId, setDeletingEntryId] = useState(null);

  async function loadEntries() {
    if (!worker) return;
    if (entries.length === 0) setLoading(true);
    try {
      const rows = await api.getEntries({ labourer_id: worker.id, limit: 200 });
      if (Array.isArray(rows)) setEntries(rows);
    } catch (err) {
      if (entries.length === 0) onNotify(err.message || t.errorGeneric, true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setEntries(initialEntries);
    loadEntries();
  }, [worker?.id]);

  // Group entries by date (YYYY-MM-DD) for per-day analysis
  const groupedByDay = useMemo(() => {
    const map = new Map();
    for (const e of entries) {
      const d = e.entry_date || "";
      if (!map.has(d)) {
        map.set(d, { date: d, totalKg: 0, totalAmount: 0, items: [] });
      }
      const grp = map.get(d);
      grp.items.push(e);
      grp.totalKg += Number(e.weight_kg || 0);
      grp.totalAmount += Number(e.amount || 0);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [entries]);

  // Live totals computed from entries if loaded, falling back to worker summary
  const summary = useMemo(() => {
    if (!worker) return { picked: 0, earned: 0, paid: 0, pending: 0 };
    if (loading && entries.length === 0) {
      return {
        picked: worker.total_kg || 0,
        earned: worker.total_earnings || 0,
        paid: worker.total_paid || 0,
        pending: worker.pending_balance || 0,
      };
    }
    const picked = entries.reduce((s, e) => s + Number(e.weight_kg || 0), 0);
    const earned = entries.reduce((s, e) => s + Number(e.amount || 0), 0);
    const paid = Number(worker.total_paid || 0);
    return {
      picked: Math.round(picked * 100) / 100,
      earned: Math.round(earned * 100) / 100,
      paid: Math.round(paid * 100) / 100,
      pending: Math.round((earned - paid) * 100) / 100,
    };
  }, [entries, loading, worker]);

  function startEdit(entry) {
    setEditingEntry(entry);
    setEditDate(entry.entry_date);
    setEditFieldId(String(entry.field_id));
    setEditWeight(String(entry.weight_kg));
    setEditRate(String(entry.rate_per_kg));
    setEditNotes(entry.notes || "");
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    const w = parseFloat(editWeight);
    const r = parseFloat(editRate);
    if (!editingEntry || !editDate || !editFieldId || !(w > 0) || r < 0) return;

    setSavingEdit(true);
    try {
      await api.updateEntry(editingEntry.id, {
        entry_date: editDate,
        labourer_id: worker.id,
        field_id: Number(editFieldId),
        weight_kg: w,
        rate_per_kg: r,
        notes: editNotes.trim(),
      });
      setEditingEntry(null);
      onNotify(t.entryUpdated || "Entry updated!");
      await loadEntries();
      await onChanged();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
    } finally {
      setSavingEdit(false);
    }
  }

  async function confirmDeleteEntry() {
    if (!deletingEntryId) return;
    const id = deletingEntryId;
    setDeletingEntryId(null);
    try {
      await api.deleteEntry(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
      onNotify(t.entryDeleted || "Entry deleted!");
      await onChanged();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
      await loadEntries();
    }
  }

  if (!worker) return null;

  const editPreviewAmt =
    Math.round((parseFloat(editWeight) || 0) * (parseFloat(editRate) || 0) * 100) / 100;

  return (
    <div className="modal-backdrop picker-backdrop" onClick={onClose}>
      <div
        className="picker-sheet worker-detail-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t.workerDetails}
      >
        {/* Header */}
        <div className="picker-sheet-header" style={{ marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <button
              type="button"
              className="picker-close-btn"
              onClick={onClose}
              aria-label={t.back || "Back"}
            >
              <ArrowLeft size={19} />
            </button>
            <div style={{ minWidth: 0 }}>
              <h3 className="picker-sheet-title" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {localizeName(worker.name, lang)}
              </h3>
              {worker.phone && (
                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 600 }}>
                  📱 {worker.phone}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            className="picker-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Summary 2x2 Grid */}
        <div className="worker-summary-grid">
          <div className="worker-summary-box">
            <span className="worker-summary-label">{t.picked}</span>
            <strong className="worker-summary-val">{formatKg(summary.picked)}</strong>
          </div>
          <div className="worker-summary-box">
            <span className="worker-summary-label">{t.earned}</span>
            <strong className="worker-summary-val">{formatINR(summary.earned)}</strong>
          </div>
          <div className="worker-summary-box">
            <span className="worker-summary-label">{t.paid}</span>
            <strong className="worker-summary-val">{formatINR(summary.paid)}</strong>
          </div>
          <div className={`worker-summary-box ${summary.pending > 0 ? "amber" : "green"}`}>
            <span className="worker-summary-label">{t.balance}</span>
            <strong className="worker-summary-val">{formatINR(summary.pending)}</strong>
          </div>
        </div>

        {/* Inline Edit Entry Form */}
        {editingEntry && (
          <form className="worker-edit-card form-grid" onSubmit={handleSaveEdit}>
            <div className="card-header" style={{ marginBottom: 2 }}>
              <h4 className="card-title" style={{ fontSize: "1rem" }}>
                <Pencil size={16} color="#196338" />
                <span>{t.editEntry || "Edit Entry"}</span>
              </h4>
              <button
                type="button"
                className="picker-close-btn"
                style={{ width: 30, height: 30 }}
                onClick={() => setEditingEntry(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="form-row-2">
              <div className="field-group">
                <label className="field-label">{t.date}</label>
                <input
                  type="date"
                  className="input"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{t.field}</label>
                <SelectModal
                  value={editFieldId}
                  onChange={setEditFieldId}
                  title={t.selectField}
                  placeholder={t.selectField}
                  icon={MapPin}
                  options={fields.map((f) => ({
                    value: f.id,
                    label: localizeName(f.name, lang),
                    sub: f.area_acres ? `${f.area_acres} ${t.acres}` : undefined,
                  }))}
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="field-group">
                <label className="field-label">{t.weightKg}</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  inputMode="decimal"
                  className="input"
                  value={editWeight}
                  onChange={(e) => setEditWeight(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{t.ratePerKg}</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  inputMode="decimal"
                  className="input"
                  value={editRate}
                  onChange={(e) => setEditRate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">{t.notesOptional}</label>
              <input
                type="text"
                className="input"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <strong style={{ color: "var(--primary)", fontSize: "1.05rem" }}>
                = {formatINR(editPreviewAmt)}
              </strong>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingEntry(null)}
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingEdit}
                >
                  <Check size={16} />
                  <span>{t.save}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Per-Day Entries List */}
        <div className="worker-days-scroll">
          <div style={{ fontSize: "0.85rem", fontWeight: 800, color: "var(--text-muted)", marginBottom: 8 }}>
            {t.perDayEntries || "Per-Day Entries"} ({entries.length})
          </div>

          {loading ? (
            <div className="empty-state">{t.loading}</div>
          ) : groupedByDay.length === 0 ? (
            <div className="empty-state">
              <p>{t.noEntriesYet}</p>
            </div>
          ) : (
            <div className="worker-day-list">
              {groupedByDay.map((day) => (
                <div key={day.date} className="worker-day-group">
                  <div className="worker-day-header">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Calendar size={14} color="#196338" />
                      <strong>{day.date}</strong>
                    </span>
                    <span className="worker-day-totals">
                      {formatKg(Math.round(day.totalKg * 100) / 100)} ·{" "}
                      <strong>{formatINR(Math.round(day.totalAmount * 100) / 100)}</strong>
                    </span>
                  </div>

                  {day.items.map((entry) => (
                    <div key={entry.id} className="worker-entry-row">
                      <div className="worker-entry-info">
                        <div className="worker-entry-title">
                          {localizeName(entry.field_name, lang)} ·{" "}
                          <span style={{ color: "var(--primary)" }}>{formatKg(entry.weight_kg)}</span>
                        </div>
                        <div className="worker-entry-sub">
                          {formatINR(entry.rate_per_kg)}{t.perKg} = <strong>{formatINR(entry.amount)}</strong>
                          {entry.notes ? ` · ${entry.notes}` : ""}
                        </div>
                      </div>
                      <div className="worker-entry-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm touch-target"
                          style={{ minWidth: 38, minHeight: 38, padding: 6 }}
                          onClick={() => startEdit(entry)}
                          title={t.edit}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost touch-target"
                          style={{ minWidth: 38, minHeight: 38, padding: 6 }}
                          onClick={() => setDeletingEntryId(entry.id)}
                          title={t.delete}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <ConfirmModal
          open={deletingEntryId !== null}
          title={t.delete || "Delete"}
          message={t.deleteConfirm}
          confirmLabel={t.delete || "Delete"}
          cancelLabel={t.cancel || "Cancel"}
          variant="danger"
          icon={Trash2}
          onConfirm={confirmDeleteEntry}
          onCancel={() => setDeletingEntryId(null)}
        />
      </div>
    </div>
  );
}
