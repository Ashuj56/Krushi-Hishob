const { Router } = require("express");
const { getDb, all, get, run, requireLabourer, getFarmerId } = require("../db");
const { getCache, setCache, invalidateFarmer } = require("../cache");

const router = Router();

const JOIN = `
  SELECT p.id, p.payment_date, p.labourer_id, p.amount, p.method, p.notes, p.client_tx_id, p.created_at,
         l.name AS labourer_name
  FROM payments p
  JOIN labourers l ON l.id = p.labourer_id
`;

router.get("/", async (req, res, next) => {
  try {
    const { labourer_id, start_date, end_date, limit = 100 } = req.query;
    const fid = getFarmerId(req);
    const cacheKey = `payments:${req.originalUrl || req.url}`;
    const cached = getCache(fid, cacheKey);
    if (cached !== undefined) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }

    const clauses = ["p.farmer_id = ?", "p.deleted_at IS NULL", "l.deleted_at IS NULL"];
    const params = [fid];

    if (labourer_id) { clauses.push("p.labourer_id = ?");  params.push(Number(labourer_id)); }
    if (start_date)  { clauses.push("p.payment_date >= ?"); params.push(start_date); }
    if (end_date)    { clauses.push("p.payment_date <= ?"); params.push(end_date); }
    const where = `WHERE ${clauses.join(" AND ")}`;
    params.push(Math.min(Number(limit) || 100, 500));

    const db = await getDb();
    const rows = await all(db, `${JOIN} ${where} ORDER BY p.payment_date DESC, p.id DESC LIMIT ?`, params);
    setCache(fid, cacheKey, rows);
    res.setHeader("X-Cache", "MISS");
    res.json(rows);
  } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const { payment_date, labourer_id, amount, method = "Cash", notes = "", client_tx_id = null } = req.body;
    if (!payment_date || !labourer_id || !(amount > 0))
      return res.status(422).json({ detail: "payment_date, labourer_id and amount > 0 are required" });

    const db = await getDb();
    const fid = getFarmerId(req);

    // Idempotency check
    if (client_tx_id) {
      const existing = await get(db, `${JOIN} WHERE p.client_tx_id = ? AND p.farmer_id = ?`, [String(client_tx_id), fid]);
      if (existing) return res.status(200).json(existing);
    }

    const lab = await requireLabourer(db, Number(labourer_id), fid);
    const amt = Math.round(parseFloat(amount) * 100) / 100;

    try {
      const { row } = await run(db,
        "INSERT INTO payments (farmer_id,payment_date,labourer_id,amount,method,notes,client_tx_id) VALUES (?,?,?,?,?,?,?) RETURNING *",
        [fid, payment_date, Number(labourer_id), amt, (method||"Cash").trim(), notes.trim(), client_tx_id ? String(client_tx_id) : null]
      );
      invalidateFarmer(fid);
      return res.status(201).json({ ...row, labourer_name: lab.name });
    } catch (insertErr) {
      if (insertErr && insertErr.code === "23505" && client_tx_id) {
        const existing = await get(db, `${JOIN} WHERE p.client_tx_id = ? AND p.farmer_id = ?`, [String(client_tx_id), fid]);
        if (existing) return res.status(200).json(existing);
      }
      throw insertErr;
    }
  } catch (e) { next(e); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const id = Number(req.params.id);
    if (!(await get(db, "SELECT id FROM payments WHERE id=? AND farmer_id = ? AND deleted_at IS NULL", [id, fid])))
      return res.status(404).json({ detail: "Payment not found" });
    await run(db, "UPDATE payments SET deleted_at = NOW() WHERE id=? AND farmer_id = ? AND deleted_at IS NULL", [id, fid]);
    invalidateFarmer(fid);
    res.json({ deleted: true, id });
  } catch (e) { next(e); }
});

module.exports = router;
