const { Router } = require("express");
const { getDb, all, get, getRate, getFarmerId } = require("../db");
const { getCache, setCache } = require("../cache");

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const today = req.query.today || new Date().toISOString().slice(0, 10);
    const fid   = getFarmerId(req);
    const cacheKey = `dashboard:${today}`;
    const cached = getCache(fid, cacheKey);
    if (cached !== undefined) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }

    const db    = await getDb();
    const rate  = await getRate(db, fid);

    const totals = await get(db, `
      SELECT COALESCE(SUM(weight_kg),0) AS total_kg,
             COALESCE(SUM(amount),0)    AS total_earnings
      FROM picking_entries WHERE farmer_id = ? AND deleted_at IS NULL
    `, [fid]);

    const paid = await get(db, "SELECT COALESCE(SUM(amount),0) AS total_paid FROM payments WHERE farmer_id = ? AND deleted_at IS NULL", [fid]);
    const todayRow = await get(db, "SELECT COALESCE(SUM(weight_kg),0) AS today_kg, COALESCE(SUM(amount),0) AS today_earnings FROM picking_entries WHERE entry_date=? AND farmer_id = ? AND deleted_at IS NULL", [today, fid]);
    const counts = await get(db, `
      SELECT
        (SELECT COUNT(*) FROM labourers WHERE is_active=1 AND farmer_id = ? AND deleted_at IS NULL) AS active_labourers,
        (SELECT COUNT(*) FROM fields WHERE farmer_id = ? AND deleted_at IS NULL) AS total_fields
    `, [fid, fid]);

    const recentEntries = await all(db, `
      SELECT pe.id, pe.entry_date, pe.labourer_id, pe.field_id,
             pe.weight_kg, pe.rate_per_kg, pe.amount, pe.notes,
             l.name AS labourer_name, f.name AS field_name
      FROM picking_entries pe
      JOIN labourers l ON l.id = pe.labourer_id AND l.deleted_at IS NULL
      JOIN fields    f ON f.id = pe.field_id    AND f.deleted_at IS NULL
      WHERE pe.farmer_id = ? AND pe.entry_date = ? AND pe.deleted_at IS NULL
      ORDER BY pe.id DESC LIMIT 50
    `, [fid, today]);

    const recentPayments = await all(db, `
      SELECT p.id, p.payment_date, p.labourer_id, p.amount, p.method, p.notes,
             l.name AS labourer_name
      FROM payments p
      JOIN labourers l ON l.id = p.labourer_id AND l.deleted_at IS NULL
      WHERE p.farmer_id = ? AND p.deleted_at IS NULL
      ORDER BY p.payment_date DESC, p.id DESC LIMIT 5
    `, [fid]);

    const fieldTotals = await all(db, `
      SELECT f.id, f.name, f.area_acres,
             COALESCE(SUM(pe.weight_kg),0) AS total_kg,
             COALESCE(SUM(pe.amount),0)    AS total_earnings
      FROM fields f
      LEFT JOIN picking_entries pe ON pe.field_id = f.id AND pe.farmer_id = ? AND pe.deleted_at IS NULL
      WHERE f.farmer_id = ? AND f.deleted_at IS NULL
      GROUP BY f.id, f.name, f.area_acres
      ORDER BY total_kg DESC, f.name ASC
    `, [fid, fid]);

    const totalEarnings = Math.round((totals ? Number(totals.total_earnings) : 0) * 100) / 100;
    const totalPaid     = Math.round((paid ? Number(paid.total_paid) : 0) * 100) / 100;

    const payload = {
      farmer_id:        fid,
      rate_per_kg:      rate,
      today_date:       today,
      today_kg:         Math.round((todayRow ? Number(todayRow.today_kg) : 0) * 100) / 100,
      today_earnings:   Math.round((todayRow ? Number(todayRow.today_earnings) : 0) * 100) / 100,
      total_kg:         Math.round((totals ? Number(totals.total_kg) : 0) * 100) / 100,
      total_earnings:   totalEarnings,
      total_paid:       totalPaid,
      pending_balance:  Math.round((totalEarnings - totalPaid) * 100) / 100,
      active_labourers: counts ? Number(counts.active_labourers) : 0,
      total_fields:     counts ? Number(counts.total_fields) : 0,
      recent_entries:   recentEntries,
      recent_payments:  recentPayments,
      field_totals:     fieldTotals.map(f => ({
        ...f,
        total_kg:       Math.round(Number(f.total_kg) * 100) / 100,
        total_earnings: Math.round(Number(f.total_earnings) * 100) / 100,
      })),
    };
    setCache(fid, cacheKey, payload);
    res.setHeader("X-Cache", "MISS");
    res.json(payload);
  } catch (e) { next(e); }
});

module.exports = router;
