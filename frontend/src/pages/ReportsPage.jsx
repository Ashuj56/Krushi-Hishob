import React, { useState, useEffect } from "react";
import { BarChart3, Calendar, Scale, TrendingUp, Wallet, Users, MapPin } from "lucide-react";
import { api } from "../api";
import { formatINR, formatKg } from "../i18n";
import { localizeName } from "../transliterate";

export default function ReportsPage({ today, t, lang, onNotify }) {
  const [period, setPeriod] = useState("daily"); // daily | weekly | monthly
  const [refDate, setRefDate] = useState(today);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const data = await api.getReports(period, refDate);
        if (!cancelled) setReport(data);
      } catch (err) {
        if (!cancelled) onNotify(err.message || t.errorGeneric, true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [period, refDate]);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">{t.reportsTitle}</h1>
      </div>

      <div className="segmented">
        <button
          type="button"
          className={`segmented-btn ${period === "daily" ? "active" : ""}`}
          onClick={() => setPeriod("daily")}
        >
          {t.daily}
        </button>
        <button
          type="button"
          className={`segmented-btn ${period === "weekly" ? "active" : ""}`}
          onClick={() => setPeriod("weekly")}
        >
          {t.weekly}
        </button>
        <button
          type="button"
          className={`segmented-btn ${period === "monthly" ? "active" : ""}`}
          onClick={() => setPeriod("monthly")}
        >
          {t.monthly}
        </button>
      </div>

      <div className="card">
        <div className="form-row-2" style={{ alignItems: "end" }}>
          <div className="field-group">
            <label className="field-label">{t.date}</label>
            <input
              type="date"
              className="input"
              value={refDate}
              onChange={(e) => setRefDate(e.target.value)}
            />
          </div>
          {report && (
            <div className="field-group">
              <div className="field-label">{t.periodRange}</div>
              <div
                style={{
                  minHeight: 52,
                  display: "flex",
                  alignItems: "center",
                  fontWeight: 800,
                  fontSize: "1rem",
                  color: "var(--primary)",
                  padding: "0 8px",
                }}
              >
                {report.start_date === report.end_date
                  ? report.start_date
                  : `${report.start_date} → ${report.end_date}`}
              </div>
            </div>
          )}
        </div>
      </div>

      {loading || !report ? (
        <div className="empty-state">{t.loading}</div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card highlight-green">
              <div className="stat-card-icon-wrap">
                <Scale size={18} />
              </div>
              <div>
                <div className="stat-label">{t.totalCotton}</div>
                <div className="stat-value">{formatKg(report.total_kg)}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-icon-wrap">
                <TrendingUp size={18} />
              </div>
              <div>
                <div className="stat-label">{t.totalEarnings}</div>
                <div className="stat-value">{formatINR(report.total_earnings)}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-icon-wrap">
                <Wallet size={18} />
              </div>
              <div>
                <div className="stat-label">{t.totalPaid}</div>
                <div className="stat-value">{formatINR(report.total_paid)}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-icon-wrap">
                <Calendar size={18} />
              </div>
              <div>
                <div className="stat-label">{t.entriesCount}</div>
                <div className="stat-value">{report.entry_count}</div>
              </div>
            </div>
          </div>

          {report.by_labourer.length === 0 && report.by_field.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <p>{t.noDataPeriod}</p>
              </div>
            </div>
          ) : (
            <>
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">
                    <Users size={19} color="#196338" />
                    <span>{t.byLabourer}</span>
                  </h2>
                  <span className="card-badge-count">{report.by_labourer.length}</span>
                </div>
                <div className="list">
                  {report.by_labourer.map((item) => (
                    <div key={item.labourer_id} className="list-item">
                      <div className="list-item-main">
                        <div className="list-item-title">{localizeName(item.labourer_name, lang)}</div>
                        <div className="list-item-sub">
                          {t.paid}: {formatINR(item.total_paid)}
                        </div>
                      </div>
                      <div className="list-item-right">
                        <span className="amount-bold">{formatKg(item.total_kg)}</span>
                        <span className="badge badge-green">
                          {formatINR(item.total_earnings)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">
                    <MapPin size={19} color="#196338" />
                    <span>{t.byField}</span>
                  </h2>
                  <span className="card-badge-count">{report.by_field.length}</span>
                </div>
                <div className="list">
                  {report.by_field.map((item) => (
                    <div key={item.field_id} className="list-item">
                      <div className="list-item-main">
                        <div className="list-item-title">{localizeName(item.field_name, lang)}</div>
                      </div>
                      <div className="list-item-right">
                        <span className="amount-bold">{formatKg(item.total_kg)}</span>
                        <span className="list-item-sub">
                          {formatINR(item.total_earnings)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {period !== "daily" && report.daily_breakdown.length > 0 && (
                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">
                      <Calendar size={19} color="#536456" />
                      <span>{t.dayByDay}</span>
                    </h2>
                  </div>
                  <div className="list">
                    {report.daily_breakdown.map((d) => (
                      <div key={d.date} className="list-item">
                        <div className="list-item-main">
                          <div className="list-item-title">{d.date}</div>
                        </div>
                        <div className="list-item-right">
                          <span className="amount-bold">{formatKg(d.total_kg)}</span>
                          <span className="list-item-sub">
                            {formatINR(d.total_earnings)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
