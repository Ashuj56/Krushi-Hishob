import React, { useState, useEffect, useMemo, useRef } from "react";
import { Trash2, Check, Users, Scale, Calendar, MapPin, User, Sparkles, Search, X, Plus } from "lucide-react";
import { api } from "../api";
import { formatINR, formatKg } from "../i18n";
import { localizeName } from "../transliterate";
import SelectModal from "../components/SelectModal";

/** Evaluate inline `+` weight additions like "12.5 + 8 + 14" -> 34.5 */
function evalWeightExpr(expr) {
  if (typeof expr === "number") return expr > 0 ? Math.round(expr * 100) / 100 : 0;
  const parts = String(expr || "")
    .split("+")
    .map((p) => parseFloat(p.trim()))
    .filter((n) => !Number.isNaN(n) && n > 0);
  const sum = parts.reduce((acc, n) => acc + n, 0);
  return Math.round(sum * 100) / 100;
}

/** Allow only digits, decimal points, `+`, and spaces */
function sanitizeWeightExpr(raw) {
  return String(raw || "").replace(/[^0-9.+ ]/g, "");
}

export default function PickPage({
  today,
  ratePerKg,
  labourers,
  fields,
  entries,
  t,
  lang,
  onSaved,
  onOptimisticEntries,
  onNotify,
  onNavigate,
}) {
  const [mode, setMode] = useState("single"); // single | bulk
  const [entryDate, setEntryDate] = useState(today);
  const [fieldId, setFieldId] = useState("");
  const [labourerId, setLabourerId] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [notes, setNotes] = useState("");
  const [bulkWeights, setBulkWeights] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [bulkSearchQuery, setBulkSearchQuery] = useState("");
  const weightInputRef = useRef(null);

  const dayEntries = useMemo(
    () => entries.filter((e) => e.entry_date === entryDate),
    [entries, entryDate]
  );

  const filteredBulkLabourers = useMemo(() => {
    if (!bulkSearchQuery.trim()) return labourers;
    const q = bulkSearchQuery.toLowerCase().trim();
    return labourers.filter(
      (l) =>
        (l.name && l.name.toLowerCase().includes(q)) ||
        (l.phone && l.phone.includes(q))
    );
  }, [labourers, bulkSearchQuery]);

  useEffect(() => {
    if (!fieldId && fields.length > 0) setFieldId(String(fields[0].id));
  }, [fields, fieldId]);

  useEffect(() => {
    if (!labourerId && labourers.length > 0) setLabourerId(String(labourers[0].id));
  }, [labourers, labourerId]);

  const parsedWeight = evalWeightExpr(weightKg);
  const calculated = Math.round(parsedWeight * ratePerKg * 100) / 100;
  const bagParts = String(weightKg || "")
    .split("+")
    .map((p) => parseFloat(p.trim()))
    .filter((n) => !Number.isNaN(n) && n > 0);

  function handleAppendBag(amountOrPlus) {
    const trimmed = String(weightKg || "").trim();
    if (amountOrPlus === "+") {
      if (!trimmed || trimmed.endsWith("+")) {
        weightInputRef.current?.focus();
        return;
      }
      setWeightKg(`${trimmed} + `);
      weightInputRef.current?.focus();
      return;
    }
    if (!trimmed) {
      setWeightKg(String(amountOrPlus));
    } else if (trimmed.endsWith("+")) {
      setWeightKg(`${trimmed} ${amountOrPlus}`);
    } else {
      setWeightKg(`${trimmed} + ${amountOrPlus}`);
    }
  }

  const bulkTotalKg = Object.values(bulkWeights).reduce(
    (sum, v) => sum + evalWeightExpr(v),
    0
  );
  const bulkTotalAmount = Math.round(bulkTotalKg * ratePerKg * 100) / 100;

  async function handleSingleSubmit(e) {
    e.preventDefault();
    if (!labourerId || !fieldId || parsedWeight <= 0) return;

    const prevWeight = weightKg;
    const prevNotes = notes;
    const payload = {
      entry_date: entryDate,
      labourer_id: Number(labourerId),
      field_id: Number(fieldId),
      weight_kg: parsedWeight,
      rate_per_kg: ratePerKg,
      notes: prevNotes,
    };
    const lab = labourers.find((l) => Number(l.id) === Number(labourerId));
    const fld = fields.find((f) => Number(f.id) === Number(fieldId));
    const optimisticRow = {
      id: `tmp_${Date.now()}`,
      ...payload,
      amount: calculated,
      labourer_name: lab ? lab.name : "",
      field_name: fld ? fld.name : "",
    };

    // Optimistic UI: clear form, show toast, and update state immediately
    setWeightKg("");
    setNotes("");
    onNotify(t.entrySaved);
    if (onOptimisticEntries) onOptimisticEntries([optimisticRow]);

    try {
      const res = await api.createEntry(payload);
      if (res?.offline) {
        onNotify(t.savedOfflineToast || t.entrySaved);
      }
      onSaved();
    } catch (err) {
      // Restore inputs on real server failure so no data is lost
      setWeightKg(prevWeight);
      setNotes(prevNotes);
      onNotify(err.message || t.errorGeneric, true);
      onSaved();
    }
  }

  async function handleBulkSubmit(e) {
    e.preventDefault();
    if (!fieldId) return;
    const items = Object.entries(bulkWeights)
      .map(([lid, w]) => ({ labourer_id: Number(lid), weight_kg: evalWeightExpr(w) }))
      .filter((item) => item.weight_kg > 0);
    if (items.length === 0) return;

    const prevBulk = { ...bulkWeights };
    const payload = {
      entry_date: entryDate,
      field_id: Number(fieldId),
      rate_per_kg: ratePerKg,
      items,
    };
    const fld = fields.find((f) => Number(f.id) === Number(fieldId));
    const optimisticRows = items.map((item, idx) => {
      const lab = labourers.find((l) => Number(l.id) === item.labourer_id);
      return {
        id: `tmp_${Date.now()}_${idx}`,
        entry_date: entryDate,
        labourer_id: item.labourer_id,
        field_id: Number(fieldId),
        weight_kg: item.weight_kg,
        rate_per_kg: ratePerKg,
        amount: Math.round(item.weight_kg * ratePerKg * 100) / 100,
        notes: "",
        labourer_name: lab ? lab.name : "",
        field_name: fld ? fld.name : "",
      };
    });

    // Optimistic UI: clear inputs, show toast, and update state immediately
    setBulkWeights({});
    onNotify(t.entriesSaved);
    if (onOptimisticEntries) onOptimisticEntries(optimisticRows);

    try {
      const res = await api.createBulkEntries(payload);
      if (res?.offline) {
        onNotify(t.savedOfflineToast || t.entriesSaved);
      }
      onSaved();
    } catch (err) {
      // Restore inputs on real server failure
      setBulkWeights(prevBulk);
      onNotify(err.message || t.errorGeneric, true);
      onSaved();
    }
  }

  async function handleDelete(id) {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await api.deleteEntry(id);
      await onSaved();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
    }
  }

  if (labourers.length === 0 || fields.length === 0) {
    return (
      <div className="card">
        <div className="empty-state">
          <p>{t.addFirstSetup}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate("people")}
          >
            <Users size={20} />
            <span>{t.goToPeople}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">{t.dailyEntryTitle}</h1>
      </div>

      <div className="segmented">
        <button
          type="button"
          className={`segmented-btn ${mode === "single" ? "active" : ""}`}
          onClick={() => setMode("single")}
        >
          {t.quickSingle}
        </button>
        <button
          type="button"
          className={`segmented-btn ${mode === "bulk" ? "active" : ""}`}
          onClick={() => setMode("bulk")}
        >
          {t.quickBulk}
        </button>
      </div>

      {mode === "single" ? (
        <form className="card form-grid" onSubmit={handleSingleSubmit}>
          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label">{t.date}</label>
              <input
                type="date"
                className="input"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label">{t.field}</label>
              <SelectModal
                value={fieldId}
                onChange={setFieldId}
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

          <div className="field-group">
            <label className="field-label">{t.labourer}</label>
            <SelectModal
              value={labourerId}
              onChange={setLabourerId}
              title={t.selectLabourer}
              placeholder={t.selectLabourer}
              searchable={true}
              searchPlaceholder={t.searchLabourers}
              emptyText={t.noMatchingLabourers}
              icon={User}
              options={labourers.map((l) => ({
                value: l.id,
                label: localizeName(l.name, lang),
                sub: l.phone ? `📱 ${l.phone}` : undefined,
                searchText: `${l.name} ${l.phone || ""}`,
              }))}
            />
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label">{t.weightKg}</label>
              <input
                ref={weightInputRef}
                type="text"
                inputMode="decimal"
                placeholder="e.g. 12.5 + 8"
                className="input"
                style={{ fontSize: "1.15rem", fontWeight: 800 }}
                value={weightKg}
                onChange={(e) => setWeightKg(sanitizeWeightExpr(e.target.value))}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label">{t.ratePerKg}</label>
              <input
                type="text"
                className="input"
                value={`${formatINR(ratePerKg)}${t.perKg}`}
                readOnly
                style={{ background: "var(--surface-alt)", color: "var(--text-muted)", fontWeight: 700 }}
              />
            </div>
          </div>

          {/* Tap-to-Add Bag / Pera Quick Chip Bar */}
          <div className="bag-chip-bar" role="group" aria-label={t.addBagLabel}>
            <button
              type="button"
              className="bag-chip bag-chip-plus"
              onClick={() => handleAppendBag("+")}
            >
              <Plus size={14} />
              <span>{t.addBagChip || "Add Bag (+)"}</span>
            </button>
            {weightKg && (
              <button
                type="button"
                className="bag-chip bag-chip-clear"
                onClick={() => setWeightKg("")}
              >
                <X size={13} />
                <span>{t.clearChip || "Clear"}</span>
              </button>
            )}
          </div>

          <div className="calc-banner">
            <div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                {t.calculatedAmount}
                {bagParts.length > 1 ? ` · ${bagParts.length} ${t.bagsCount || "bags"}` : ""}
              </div>
              <div style={{ fontSize: "0.9rem", color: "var(--text)" }}>
                {parsedWeight > 0 ? `${parsedWeight} kg × ${formatINR(ratePerKg)}` : `0 kg`}
              </div>
            </div>
            <div className="calc-banner-value">{formatINR(calculated)}</div>
          </div>

          <div className="field-group">
            <label className="field-label">{t.notesOptional}</label>
            <input
              type="text"
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="..."
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting || parsedWeight <= 0}
          >
            <Check size={22} />
            <span>{t.saveEntry}</span>
          </button>
        </form>
      ) : (
        <form className="card form-grid" onSubmit={handleBulkSubmit}>
          <div className="form-row-2">
            <div className="field-group">
              <label className="field-label">{t.date}</label>
              <input
                type="date"
                className="input"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label">{t.field}</label>
              <SelectModal
                value={fieldId}
                onChange={setFieldId}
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

          <div style={{ fontSize: "0.88rem", fontWeight: 600, color: "var(--text-muted)", padding: "2px 0" }}>
            {t.bulkHint}
          </div>

          {labourers.length > 0 && (
            <div className="search-bar-wrap">
              <Search size={18} className="search-icon" />
              <input
                type="text"
                className="search-input"
                placeholder={t.searchLabourers}
                value={bulkSearchQuery}
                onChange={(e) => setBulkSearchQuery(e.target.value)}
              />
              {bulkSearchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setBulkSearchQuery("")}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          )}

          {filteredBulkLabourers.length === 0 ? (
            <div className="empty-state">
              <p>{t.noMatchingLabourers}</p>
            </div>
          ) : (
            <div className="list">
              {filteredBulkLabourers.map((l) => {
                const rawVal = bulkWeights[l.id] || "";
                const rowKg = evalWeightExpr(rawVal);
                const rowBags = String(rawVal)
                  .split("+")
                  .map((p) => parseFloat(p.trim()))
                  .filter((n) => !Number.isNaN(n) && n > 0);
                return (
                  <div key={l.id} className="bulk-row">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="bulk-row-name">{localizeName(l.name, lang)}</div>
                      {rowBags.length > 1 && (
                        <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--primary)" }}>
                          {rowBags.length} {t.bagsCount || "bags"} = {formatKg(rowKg)}
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input
                        id={`bulk-input-${l.id}`}
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        className="bulk-row-input"
                        value={rawVal}
                        onChange={(e) =>
                          setBulkWeights((prev) => ({
                            ...prev,
                            [l.id]: sanitizeWeightExpr(e.target.value),
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="bag-chip bag-chip-plus"
                        style={{ padding: "8px 10px" }}
                        title={t.addBagChip || "Add Bag (+)"}
                        onClick={() => {
                          const trimmed = String(rawVal).trim();
                          if (trimmed && !trimmed.endsWith("+")) {
                            setBulkWeights((prev) => ({ ...prev, [l.id]: `${trimmed} + ` }));
                          }
                          document.getElementById(`bulk-input-${l.id}`)?.focus();
                        }}
                      >
                        <Plus size={14} />
                      </button>
                      {rawVal && (
                        <button
                          type="button"
                          className="bag-chip bag-chip-clear"
                          style={{ padding: "8px 8px", marginLeft: 0 }}
                          title={t.clearChip || "Clear"}
                          onClick={() =>
                            setBulkWeights((prev) => ({ ...prev, [l.id]: "" }))
                          }
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="calc-banner">
            <div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{t.calculatedAmount}</div>
              <div style={{ fontSize: "0.9rem", color: "var(--text)" }}>
                {formatKg(bulkTotalKg)} × {formatINR(ratePerKg)}
              </div>
            </div>
            <div className="calc-banner-value">{formatINR(bulkTotalAmount)}</div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting || bulkTotalKg <= 0}
          >
            <Check size={22} />
            <span>{t.saveAllEntries}</span>
          </button>
        </form>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Scale size={19} color="#196338" />
            <span>{t.todayPicked} ({entryDate})</span>
          </h2>
          {dayEntries.length > 0 && (
            <span className="card-badge-count">{dayEntries.length}</span>
          )}
        </div>
        {dayEntries.length === 0 ? (
          <div className="empty-state">
            <p>{t.noEntriesYet}</p>
          </div>
        ) : (
          <div className="list">
            {dayEntries.map((entry) => (
              <div key={entry.id} className="list-item">
                <div className="list-item-main">
                  <div className="list-item-title">{localizeName(entry.labourer_name, lang)}</div>
                  <div className="list-item-sub">
                    {localizeName(entry.field_name, lang)} · {entry.entry_date} · {formatINR(entry.rate_per_kg)}
                    {t.perKg}
                    {entry.notes ? ` · "${entry.notes}"` : ""}
                  </div>
                </div>
                <div className="list-item-right">
                  <span className="amount-bold">{formatKg(entry.weight_kg)}</span>
                  <span className="badge badge-green">{formatINR(entry.amount)}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-danger-ghost touch-target"
                  onClick={() => handleDelete(entry.id)}
                  title={t.delete}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
