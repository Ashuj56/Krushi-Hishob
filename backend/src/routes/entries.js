const { Router } = require("express");
const { getDb, all, get, run, getRate, requireLabourer, requireField, getFarmerId } = require("../db");
const { getCache, setCache, invalidateFarmer } = require("../cache");

const router = Router();

const JOIN = `
  SELECT pe.id, pe.entry_date, pe.labourer_id, pe.field_id,
         pe.weight_kg, pe.rate_per_kg, pe.amount, pe.notes, pe.created_at,
         l.name AS labourer_name, f.name AS field_name
  FROM picking_entries pe
  JOIN labourers l ON l.id = pe.labourer_id
  JOIN fields    f ON f.id = pe.field_id
`;

router.get("/", async (req, res, next) => {
  try {
    const { entry_date, start_date, end_date, labourer_id, field_id, limit = 100 } = req.query;
    const fid = getFarmerId(req);
    const cacheKey = `entries:${req.originalUrl || req.url}`;
    const cached = getCache(fid, cacheKey);
    if (cached !== undefined) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }

    const clauses = ["pe.farmer_id = ?"], params = [fid];

    if (entry_date)  { clauses.push("pe.entry_date = ?");  params.push(entry_date); }
    if (start_date)  { clauses.push("pe.entry_date >= ?"); params.push(start_date); }
    if (end_date)    { clauses.push("pe.entry_date <= ?"); params.push(end_date); }
    if (labourer_id) { clauses.push("pe.labourer_id = ?"); params.push(Number(labourer_id)); }
    if (field_id)    { clauses.push("pe.field_id = ?");    params.push(Number(field_id)); }

    const where = `WHERE ${clauses.join(" AND ")}`;
    params.push(Math.min(Number(limit) || 100, 500));

    const db = await getDb();
    const rows = await all(db, `${JOIN} ${where} ORDER BY pe.entry_date DESC, pe.id DESC LIMIT ?`, params);
    setCache(fid, cacheKey, rows);
    res.setHeader("X-Cache", "MISS");
    res.json(rows);
  } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const { entry_date, labourer_id, field_id, weight_kg, rate_per_kg, notes = "" } = req.body;
    if (!entry_date || !labourer_id || !field_id || !(weight_kg > 0))
      return res.status(422).json({ detail: "entry_date, labourer_id, field_id and weight_kg > 0 are required" });

    const db = await getDb();
    const fid = getFarmerId(req);
    const [lab, fld] = await Promise.all([
      requireLabourer(db, Number(labourer_id), fid),
      requireField(db, Number(field_id), fid),
    ]);

    const rate   = rate_per_kg != null ? Math.round(parseFloat(rate_per_kg) * 100) / 100 : await getRate(db, fid);
    const weight = Math.round(parseFloat(weight_kg) * 100) / 100;
    const amount = Math.round(weight * rate * 100) / 100;

    const { row } = await run(db,
      "INSERT INTO picking_entries (farmer_id,entry_date,labourer_id,field_id,weight_kg,rate_per_kg,amount,notes) VALUES (?,?,?,?,?,?,?,?) RETURNING *",
      [fid, entry_date, Number(labourer_id), Number(field_id), weight, rate, amount, notes.trim()]
    );
    invalidateFarmer(fid);
    res.status(201).json({ ...row, labourer_name: lab.name, field_name: fld.name });
  } catch (e) { next(e); }
});

router.post("/bulk", async (req, res, next) => {
  try {
    const { entry_date, field_id, rate_per_kg, items } = req.body;
    if (!entry_date || !field_id || !Array.isArray(items) || items.length === 0)
      return res.status(422).json({ detail: "entry_date, field_id and items[] are required" });

    const validItems = items.filter((item) => item && item.weight_kg > 0);
    if (validItems.length === 0)
      return res.status(422).json({ detail: "No valid items (weight_kg must be > 0)" });

    const db = await getDb();
    const fid = getFarmerId(req);
    const [fld, fetchedRate] = await Promise.all([
      requireField(db, Number(field_id), fid),
      rate_per_kg != null ? Promise.resolve(Math.round(parseFloat(rate_per_kg) * 100) / 100) : getRate(db, fid),
    ]);
    const rate = fetchedRate;

    // Fetch & validate all referenced labourers in 1 query
    const labIds = [...new Set(validItems.map((i) => Number(i.labourer_id)))];
    const labPlaceholders = labIds.map(() => "?").join(",");
    const labRows = await all(
      db,
      `SELECT id, name FROM labourers WHERE farmer_id = ? AND id IN (${labPlaceholders})`,
      [fid, ...labIds]
    );
    const labMap = new Map(labRows.map((l) => [Number(l.id), l.name]));
    for (const lid of labIds) {
      if (!labMap.has(lid)) {
        const e = new Error("Labourer not found");
        e.status = 404;
        throw e;
      }
    }

    // Single multi-row INSERT ... RETURNING *
    const valueGroups = [];
    const params = [];
    for (const item of validItems) {
      const lid = Number(item.labourer_id);
      const weight = Math.round(parseFloat(item.weight_kg) * 100) / 100;
      const amount = Math.round(weight * rate * 100) / 100;
      valueGroups.push("(?,?,?,?,?,?,?,?)");
      params.push(fid, entry_date, lid, Number(field_id), weight, rate, amount, (item.notes || "").trim());
    }

    const { rows } = await run(
      db,
      `INSERT INTO picking_entries (farmer_id,entry_date,labourer_id,field_id,weight_kg,rate_per_kg,amount,notes) VALUES ${valueGroups.join(",")} RETURNING *`,
      params
    );
    invalidateFarmer(fid);
    res.status(201).json(
      rows
        .map((r) => ({
          ...r,
          labourer_name: labMap.get(Number(r.labourer_id)) || "",
          field_name: fld.name,
        }))
        .reverse()
    );
  } catch (e) { next(e); }
});

router.put("/:id", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const id = Number(req.params.id);
    const ex = await get(db, "SELECT * FROM picking_entries WHERE id=? AND farmer_id = ?", [id, fid]);
    if (!ex) return res.status(404).json({ detail: "Entry not found" });

    const entry_date  = req.body.entry_date  || ex.entry_date;
    const labourer_id = req.body.labourer_id != null ? Number(req.body.labourer_id) : ex.labourer_id;
    const field_id    = req.body.field_id    != null ? Number(req.body.field_id)    : ex.field_id;
    const weight_kg   = req.body.weight_kg   != null ? parseFloat(req.body.weight_kg)  : ex.weight_kg;
    const rate_per_kg = req.body.rate_per_kg != null ? parseFloat(req.body.rate_per_kg): ex.rate_per_kg;
    const notes       = req.body.notes       != null ? req.body.notes.trim()           : ex.notes;

    await requireLabourer(db, labourer_id, fid);
    await requireField(db, field_id, fid);
    const weight = Math.round(weight_kg * 100) / 100;
    const rate   = Math.round(rate_per_kg * 100) / 100;
    const amount = Math.round(weight * rate * 100) / 100;

    await run(db, "UPDATE picking_entries SET entry_date=?,labourer_id=?,field_id=?,weight_kg=?,rate_per_kg=?,amount=?,notes=? WHERE id=? AND farmer_id = ?",
        [entry_date, labourer_id, field_id, weight, rate, amount, notes, id, fid]);
    invalidateFarmer(fid);
    res.json(await get(db, `${JOIN} WHERE pe.id = ?`, [id]));
  } catch (e) { next(e); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const id = Number(req.params.id);
    if (!(await get(db, "SELECT id FROM picking_entries WHERE id=? AND farmer_id = ?", [id, fid])))
      return res.status(404).json({ detail: "Entry not found" });
    await run(db, "DELETE FROM picking_entries WHERE id=? AND farmer_id = ?", [id, fid]);
    invalidateFarmer(fid);
    res.json({ deleted: true, id });
  } catch (e) { next(e); }
});

module.exports = router;
