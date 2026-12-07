import React, { useState, useEffect, useMemo } from "react";
import { IndianRupee, Trash2, Check, Users, ArrowUpRight, History, Search, X, User } from "lucide-react";
import { api } from "../api";
import { formatINR, formatKg } from "../i18n";
import { localizeName } from "../transliterate";
import SelectModal from "../components/SelectModal";

export default function PayPage({
  today,
  labourers,
  payments,
  t,
  lang,
  onSaved,
  onOptimisticPayment,
  onNotify,
  onNavigate,
}) {
  const [labourerId, setLabourerId] = useState("");
  const [paymentDate, setPaymentDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Cash");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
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

  useEffect(() => {
    if (!labourerId && labourers.length > 0) {
      const withPending = labourers.find((l) => l.pending_balance > 0);
      setLabourerId(String((withPending || labourers[0]).id));
    }
  }, [labourers, labourerId]);

  const selectedLabourer = labourers.find((l) => String(l.id) === String(labourerId));
  const pending = selectedLabourer ? selectedLabourer.pending_balance : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    const amt = parseFloat(amount) || 0;
    if (!labourerId || amt <= 0) return;

    const prevAmount = amount;
    const prevNotes = notes;
    const payload = {
      payment_date: paymentDate,
      labourer_id: Number(labourerId),
      amount: amt,
      method,
      notes: prevNotes,
    };
    const optimisticRow = {
      id: `tmp_${Date.now()}`,
      ...payload,
      labourer_name: selectedLabourer ? selectedLabourer.name : "",
    };

    // Optimistic UI: clear form, show toast, and update state immediately
    setAmount("");
    setNotes("");
    onNotify(t.paymentSaved);
    if (onOptimisticPayment) onOptimisticPayment(optimisticRow);

    try {
      const res = await api.createPayment(payload);
      if (res?.offline) {
        onNotify(t.savedOfflineToast || t.paymentSaved);
      }
      onSaved();
    } catch (err) {
      // Restore form inputs on real server failure
      setAmount(prevAmount);
      setNotes(prevNotes);
      onNotify(err.message || t.errorGeneric, true);
      onSaved();
    }
  }

  async function handleDelete(id) {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await api.deletePayment(id);
      await onSaved();
    } catch (err) {
      onNotify(err.message || t.errorGeneric, true);
    }
  }

  if (labourers.length === 0) {
    return (
      <div className="card">
        <div className="empty-state">
          <p>{t.noLabourersYet}</p>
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
        <h1 className="page-title">{t.paymentsTitle}</h1>
      </div>

      <form className="card form-grid" onSubmit={handleSubmit}>
        <div className="card-header" style={{ marginBottom: 4 }}>
          <h2 className="card-title">
            <IndianRupee size={20} color="#b45309" />
            <span>{t.recordNewPayment}</span>
          </h2>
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
              sub: `${t.balance}: ${formatINR(l.pending_balance)}`,
              searchText: `${l.name} ${l.phone || ""}`,
            }))}
          />
        </div>

        {selectedLabourer && (
          <div className="calc-banner" style={{ background: "linear-gradient(135deg, #fefbf0 0%, #fef3c7 100%)", borderColor: "#fde68a" }}>
            <div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{t.pendingBalance}</div>
              <div style={{ fontSize: "1.35rem", fontWeight: 900, color: "var(--accent)" }}>
                {formatINR(pending)}
              </div>
            </div>
            {pending > 0 && (
              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={() => setAmount(String(pending))}
              >
                <span>{t.payFullBalance}</span>
              </button>
            )}
          </div>
        )}

        <div className="form-row-2">
          <div className="field-group">
            <label className="field-label">{t.amountPaid}</label>
            <input
              type="number"
              step="1"
              min="1"
              inputMode="decimal"
              placeholder="₹ 0"
              className="input"
              style={{ fontSize: "1.2rem", fontWeight: 800 }}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label className="field-label">{t.date}</label>
            <input
              type="date"
              className="input"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-row-2">
          <div className="field-group">
            <label className="field-label">{t.paymentMethod}</label>
            <select
              className="select"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              <option value="Cash">{t.cash}</option>
              <option value="UPI">{t.upi}</option>
              <option value="Bank">{t.bank}</option>
            </select>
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
        </div>

        <button
          type="submit"
          className="btn btn-accent btn-full"
          disabled={submitting || !(parseFloat(amount) > 0)}
        >
          <Check size={22} />
          <span>{t.savePayment}</span>
        </button>
      </form>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Users size={19} color="#196338" />
            <span>{t.labourerBalances}</span>
          </h2>
          <span className="card-badge-count">{labourers.length}</span>
        </div>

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

        {filteredLabourers.length === 0 ? (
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
                    {t.picked}: {formatKg(l.total_kg)} · {t.earned}: {formatINR(l.total_earnings)} · {t.paid}: {formatINR(l.total_paid)}
                  </div>
                </div>
                <div className="list-item-right">
                  {l.pending_balance > 0 ? (
                    <>
                      <span className="badge badge-amber">
                        {t.balance}: {formatINR(l.pending_balance)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: 4 }}
                        onClick={() => {
                          setLabourerId(String(l.id));
                          setAmount(String(l.pending_balance));
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <IndianRupee size={14} />
                        <span>{t.navPay}</span>
                      </button>
                    </>
                  ) : (
                    <span className="badge badge-green">{t.settled}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <History size={19} color="#536456" />
            <span>{t.paymentHistory}</span>
          </h2>
          {payments.length > 0 && (
            <span className="card-badge-count">{payments.length}</span>
          )}
        </div>
        {payments.length === 0 ? (
          <div className="empty-state">
            <p>{t.noPaymentsYet}</p>
          </div>
        ) : (
          <div className="list">
            {payments.map((p) => (
              <div key={p.id} className="list-item">
                <div className="list-item-main">
                  <div className="list-item-title">{localizeName(p.labourer_name, lang)}</div>
                  <div className="list-item-sub">
                    {p.payment_date} · {p.method}
                    {p.notes ? ` · "${p.notes}"` : ""}
                  </div>
                </div>
                <div className="list-item-right">
                  <span className="amount-bold" style={{ color: "var(--accent)" }}>
                    {formatINR(p.amount)}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-danger-ghost touch-target"
                  onClick={() => handleDelete(p.id)}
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
