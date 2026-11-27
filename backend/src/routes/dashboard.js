const { Router } = require("express");
const { getDb, all, get, getRate, getFarmerId } = require("../db");

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const today = req.query.today || new Date().toISOString().slice(0, 10);
    const db    = await getDb();
    const fid   = getFarmerId(req);
    const rate  = getRate(db, fid);

    const totals = get(db, `
      SELECT COALESCE(SUM(weight_kg),0) AS total_kg,
             COALESCE(SUM(amount),0)    AS total_earnings
      FROM picking_entries WHERE farmer_id = ?
    `, [fid]);

    const paid = get(db, "SELECT COALESCE(SUM(amount),0) AS total_paid FROM payments WHERE farmer_id = ?", [fid]);
    const todayRow = get(db, "SELECT COALESCE(SUM(weight_kg),0) AS today_kg, COALESCE(SUM(amount),0) AS today_earnings FROM picking_entries WHERE entry_date=? AND farmer_id = ?", [today, fid]);
    const counts = get(db, `
      SELECT
        (SELECT COUNT(*) FROM labourers WHERE is_active=1 AND farmer_id = ?) AS active_labourers,
        (SELECT COUNT(*) FROM fields WHERE farmer_id = ?) AS total_fields
    `, [fid, fid]);

    const recentEntries = all(db, `
      SELECT pe.id, pe.entry_date, pe.labourer_id, pe.field_id,
             pe.weight_kg, pe.rate_per_kg, pe.amount, pe.notes,
             l.name AS labourer_name, f.name AS field_name
      FROM picking_entries pe
      JOIN labourers l ON l.id = pe.labourer_id
      JOIN fields    f ON f.id = pe.field_id
      WHERE pe.farmer_id = ?
      ORDER BY pe.entry_date DESC, pe.id DESC LIMIT 8
    `, [fid]);

    const recentPayments = all(db, `
      SELECT p.id, p.payment_date, p.labourer_id, p.amount, p.method, p.notes,
             l.name AS labourer_name
      FROM payments p
      JOIN labourers l ON l.id = p.labourer_id
      WHERE p.farmer_id = ?
      ORDER BY p.payment_date DESC, p.id DESC LIMIT 5
    `, [fid]);

    const fieldTotals = all(db, `
      SELECT f.id, f.name, f.area_acres,
             COALESCE(SUM(pe.weight_kg),0) AS total_kg,
             COALESCE(SUM(pe.amount),0)    AS total_earnings
      FROM fields f
      LEFT JOIN picking_entries pe ON pe.field_id = f.id AND pe.farmer_id = ?
      WHERE f.farmer_id = ?
      GROUP BY f.id ORDER BY total_kg DESC, f.name ASC
    `, [fid, fid]);

    const totalEarnings = Math.round((totals ? totals.total_earnings : 0) * 100) / 100;
    const totalPaid     = Math.round((paid ? paid.total_paid : 0) * 100) / 100;

    res.json({
      farmer_id:        fid,
      rate_per_kg:      rate,
      today_date:       today,
      today_kg:         Math.round((todayRow ? todayRow.today_kg : 0) * 100) / 100,
      today_earnings:   Math.round((todayRow ? todayRow.today_earnings : 0) * 100) / 100,
      total_kg:         Math.round((totals ? totals.total_kg : 0) * 100) / 100,
      total_earnings:   totalEarnings,
      total_paid:       totalPaid,
      pending_balance:  Math.round((totalEarnings - totalPaid) * 100) / 100,
      active_labourers: counts ? counts.active_labourers : 0,
      total_fields:     counts ? counts.total_fields : 0,
      recent_entries:   recentEntries,
      recent_payments:  recentPayments,
      field_totals:     fieldTotals.map(f => ({
        ...f,
        total_kg:       Math.round(f.total_kg * 100) / 100,
        total_earnings: Math.round(f.total_earnings * 100) / 100,
      })),
    });
  } catch (e) { next(e); }
});

module.exports = router;
