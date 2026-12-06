import React from "react";
import { Plus, IndianRupee, Scale, Users, MapPin, TrendingUp, Calendar, Wallet } from "lucide-react";
import { formatINR, formatKg } from "../i18n";
import { localizeName } from "../transliterate";

export default function DashboardPage({ dashboard, t, lang, onNavigate }) {
  if (!dashboard) {
    return <div className="empty-state">{t.loading}</div>;
  }

  const todayStr = dashboard.today_date || new Date().toISOString().slice(0, 10);
  const todayEntries = (dashboard.recent_entries || []).filter(
    (entry) => entry.entry_date === todayStr
  );

  return (
    <div>
      <div className="stats-grid">
        <div className="stat-card highlight-green">
          <div className="stat-card-icon-wrap">
            <Calendar size={18} />
          </div>
          <div>
            <div className="stat-label">{t.todayPicked}</div>
            <div className="stat-value">{formatKg(dashboard.today_kg)}</div>
            <div className="stat-sub">{formatINR(dashboard.today_earnings)}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card-icon-wrap">
            <Scale size={18} />
          </div>
          <div>
            <div className="stat-label">{t.totalCotton}</div>
            <div className="stat-value">{formatKg(dashboard.total_kg)}</div>
            <div className="stat-sub">
              {dashboard.active_labourers} {t.activeLabourers} · {dashboard.total_fields}{" "}
              {t.cottonFields}
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card-icon-wrap">
            <TrendingUp size={18} />
          </div>
          <div>
            <div className="stat-label">{t.totalEarnings}</div>
            <div className="stat-value">{formatINR(dashboard.total_earnings)}</div>
            <div className="stat-sub">
              {t.totalPaid}: {formatINR(dashboard.total_paid)}
            </div>
          </div>
        </div>

        <div className="stat-card highlight-amber">
          <div className="stat-card-icon-wrap">
            <Wallet size={18} />
          </div>
          <div>
            <div className="stat-label">{t.pendingBalance}</div>
            <div className="stat-value">{formatINR(dashboard.pending_balance)}</div>
            <div className="stat-sub">
              {t.commonRate}: {formatINR(dashboard.rate_per_kg)}
              {t.perKg}
            </div>
          </div>
        </div>
      </div>

      <div className="quick-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onNavigate("pick")}
        >
          <Scale size={22} />
          <span>{t.recordCotton}</span>
        </button>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => onNavigate("pay")}
        >
          <IndianRupee size={22} />
          <span>{t.recordPayment}</span>
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <MapPin size={19} color="#196338" />
            <span>{t.fieldSummary}</span>
          </h2>
          {dashboard.field_totals.length > 0 && (
            <span className="card-badge-count">{dashboard.field_totals.length}</span>
          )}
        </div>
        {dashboard.field_totals.length === 0 ? (
          <div className="empty-state">
            <p>{t.noFieldsYet}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate("people")}
            >
              <Users size={16} />
              <span>{t.goToPeople}</span>
            </button>
          </div>
        ) : (
          <div className="list">
            {dashboard.field_totals.map((f) => (
              <div key={f.id} className="list-item">
                <div className="list-item-main">
                  <div className="list-item-title">{localizeName(f.name, lang)}</div>
                  {f.area_acres ? (
                    <div className="list-item-sub">
                      {f.area_acres} {t.acres}
                    </div>
                  ) : null}
                </div>
                <div className="list-item-right">
                  <span className="amount-bold">{formatKg(f.total_kg)}</span>
                  <span className="list-item-sub">{formatINR(f.total_earnings)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Scale size={19} color="#196338" />
            <span>{t.todayPicked}</span>
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate("pick")}
          >
            <Plus size={16} />
            <span>{t.navPick}</span>
          </button>
        </div>
        {todayEntries.length === 0 ? (
          <div className="empty-state">
            <p>{t.noEntriesYet}</p>
          </div>
        ) : (
          <div className="list">
            {todayEntries.map((entry) => (
              <div key={entry.id} className="list-item">
                <div className="list-item-main">
                  <div className="list-item-title">{localizeName(entry.labourer_name, lang)}</div>
                  <div className="list-item-sub">
                    {localizeName(entry.field_name, lang)} · {entry.entry_date}
                  </div>
                </div>
                <div className="list-item-right">
                  <span className="amount-bold">{formatKg(entry.weight_kg)}</span>
                  <span className="badge badge-green">
                    {formatINR(entry.amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <IndianRupee size={19} color="#b45309" />
            <span>{t.recentPayments}</span>
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate("pay")}
          >
            <Plus size={16} />
            <span>{t.navPay}</span>
          </button>
        </div>
        {dashboard.recent_payments.length === 0 ? (
          <div className="empty-state">
            <p>{t.noPaymentsYet}</p>
          </div>
        ) : (
          <div className="list">
            {dashboard.recent_payments.map((p) => (
              <div key={p.id} className="list-item">
                <div className="list-item-main">
                  <div className="list-item-title">{localizeName(p.labourer_name, lang)}</div>
                  <div className="list-item-sub">
                    {p.payment_date} · {p.method}
                  </div>
                </div>
                <div className="list-item-right">
                  <span className="amount-bold" style={{ color: "var(--accent)" }}>
                    {formatINR(p.amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
