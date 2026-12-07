const { Router } = require("express");
const { getDb, all, get, getFarmerId } = require("../db");
const { getCache, setCache } = require("../cache");

const router = Router();

function periodRange(period, anchor) {
  const d = new Date(anchor + "T00:00:00");
  if (period === "daily") return { start: anchor, end: anchor };
  if (period === "weekly") {
    const monday = new Date(d);
    monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return { start: monday.toISOString().slice(0, 10), end: sunday.toISOString().slice(0, 10) };
  }
  const start   = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-01`;
  const lastDay = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate();
  const end     = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(lastDay).padStart(2,"0")}`;
  return { start, end };
}

router.get("/", async (req, res, next) => {
  try {
    const period   = req.query.period   || "daily";
    const ref_date = req.query.ref_date || new Date().toISOString().slice(0, 10);
    if (!["daily","weekly","monthly"].includes(period))
      return res.status(422).json({ detail: "period must be daily, weekly or monthly" });

    const { start, end } = periodRange(period, ref_date);
    const fid = getFarmerId(req);
    const cacheKey = `reports:${period}:${start}:${end}`;
    const cached = getCache(fid, cacheKey);
    if (cached !== undefined) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }
    const db = await getDb();

    const sumPick = await get(db,
      "SELECT COALESCE(SUM(weight_kg),0) AS total_kg, COALESCE(SUM(amount),0) AS total_earnings, COUNT(*) AS entry_count FROM picking_entries WHERE entry_date BETWEEN ? AND ? AND farmer_id = ? AND deleted_at IS NULL",
      [start, end, fid]
    );
    const sumPay = await get(db,
      "SELECT COALESCE(SUM(amount),0) AS total_paid FROM payments WHERE payment_date BETWEEN ? AND ? AND farmer_id = ? AND deleted_at IS NULL",
      [start, end, fid]
    );

    const byLabourer = await all(db, `
      SELECT l.id AS labourer_id, l.name AS labourer_name,
             COALESCE(pe.total_kg,0) AS total_kg, COALESCE(pe.total_earnings,0) AS total_earnings,
             COALESCE(p.total_paid,0) AS total_paid
      FROM labourers l
      LEFT JOIN (
        SELECT labourer_id, SUM(weight_kg) AS total_kg, SUM(amount) AS total_earnings
        FROM picking_entries WHERE entry_date BETWEEN ? AND ? AND farmer_id = ? AND deleted_at IS NULL GROUP BY labourer_id
      ) pe ON pe.labourer_id = l.id
      LEFT JOIN (
        SELECT labourer_id, SUM(amount) AS total_paid
        FROM payments WHERE payment_date BETWEEN ? AND ? AND farmer_id = ? AND deleted_at IS NULL GROUP BY labourer_id
      ) p ON p.labourer_id = l.id
      WHERE l.farmer_id = ? AND l.deleted_at IS NULL AND (COALESCE(pe.total_kg,0) > 0 OR COALESCE(p.total_paid,0) > 0)
      ORDER BY total_kg DESC, l.name ASC
    `, [start, end, fid, start, end, fid, fid]);

    const byField = await all(db, `
      SELECT f.id AS field_id, f.name AS field_name,
             COALESCE(SUM(pe.weight_kg),0) AS total_kg, COALESCE(SUM(pe.amount),0) AS total_earnings
      FROM fields f
      JOIN picking_entries pe ON pe.field_id = f.id AND pe.farmer_id = ? AND pe.deleted_at IS NULL
      WHERE pe.entry_date BETWEEN ? AND ? AND f.farmer_id = ? AND f.deleted_at IS NULL
      GROUP BY f.id, f.name
      ORDER BY total_kg DESC, f.name ASC
    `, [fid, start, end, fid]);

    const dailyBreakdown = await all(db, `
      SELECT entry_date AS date,
             COALESCE(SUM(weight_kg),0) AS total_kg, COALESCE(SUM(amount),0) AS total_earnings
      FROM picking_entries
      WHERE entry_date BETWEEN ? AND ? AND farmer_id = ? AND deleted_at IS NULL
      GROUP BY entry_date ORDER BY entry_date DESC
    `, [start, end, fid]);

    const r2 = x => Math.round((Number(x) || 0) * 100) / 100;
    const payload = {
      period, start_date: start, end_date: end,
      total_kg:        r2(sumPick ? sumPick.total_kg : 0),
      total_earnings:  r2(sumPick ? sumPick.total_earnings : 0),
      total_paid:      r2(sumPay ? sumPay.total_paid : 0),
      entry_count:     sumPick ? Number(sumPick.entry_count) : 0,
      by_labourer:     byLabourer.map(r => ({ ...r, total_kg: r2(r.total_kg), total_earnings: r2(r.total_earnings), total_paid: r2(r.total_paid) })),
      by_field:        byField.map(r => ({ ...r, total_kg: r2(r.total_kg), total_earnings: r2(r.total_earnings) })),
      daily_breakdown: dailyBreakdown.map(r => ({ ...r, total_kg: r2(r.total_kg), total_earnings: r2(r.total_earnings) })),
    };
    setCache(fid, cacheKey, payload);
    res.setHeader("X-Cache", "MISS");
    res.json(payload);
  } catch (e) { next(e); }
});

module.exports = router;
