const { Router } = require("express");
const { getDb, all, get, run, requireField, getFarmerId } = require("../db");
const { getCache, setCache, invalidateFarmer } = require("../cache");

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const fid  = getFarmerId(req);
    const cached = getCache(fid, "fields");
    if (cached !== undefined) {
      res.setHeader("X-Cache", "HIT");
      return res.json(cached);
    }
    const db   = await getDb();
    const sql  = `
      SELECT f.id, f.name, f.area_acres, f.notes, f.created_at,
             COALESCE(SUM(pe.weight_kg),0) AS total_kg,
             COALESCE(SUM(pe.amount),0)    AS total_earnings,
             COUNT(pe.id)                  AS entry_count
      FROM fields f
      LEFT JOIN picking_entries pe ON pe.field_id = f.id AND pe.farmer_id = ? AND pe.deleted_at IS NULL
      WHERE f.farmer_id = ? AND f.deleted_at IS NULL
      GROUP BY f.id, f.name, f.area_acres, f.notes, f.created_at
      ORDER BY f.name ASC
    `;
    const rows = await all(db, sql, [fid, fid]);
    const data = rows.map(r => ({
      ...r,
      total_kg:       Math.round(Number(r.total_kg || 0) * 100) / 100,
      total_earnings: Math.round(Number(r.total_earnings || 0) * 100) / 100,
      entry_count:    Number(r.entry_count || 0),
    }));
    setCache(fid, "fields", data);
    res.setHeader("X-Cache", "MISS");
    res.json(data);
  } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name) return res.status(422).json({ detail: "Field name cannot be empty" });
    const area = req.body.area_acres != null ? (parseFloat(req.body.area_acres) || null) : null;

    const db = await getDb();
    const fid = getFarmerId(req);
    const { row } = await run(db,
      "INSERT INTO fields (farmer_id, name, area_acres, notes) VALUES (?, ?, ?, ?) RETURNING *",
      [fid, name, area, (req.body.notes || "").trim()]
    );
    invalidateFarmer(fid);
    res.status(201).json({ ...row, total_kg: 0, total_earnings: 0, entry_count: 0 });
  } catch (e) { next(e); }
});

router.put("/:id", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const id = Number(req.params.id);
    const ex = await get(db, "SELECT * FROM fields WHERE id=? AND farmer_id = ? AND deleted_at IS NULL", [id, fid]);
    if (!ex) return res.status(404).json({ detail: "Field not found" });

    const name  = req.body.name       != null ? req.body.name.trim() : ex.name;
    if (!name) return res.status(422).json({ detail: "Field name cannot be empty" });
    const area  = req.body.area_acres != null ? (parseFloat(req.body.area_acres) || null) : ex.area_acres;
    const notes = req.body.notes      != null ? req.body.notes.trim() : ex.notes;

    await run(db, "UPDATE fields SET name=?,area_acres=?,notes=? WHERE id=? AND farmer_id = ? AND deleted_at IS NULL", [name, area, notes, id, fid]);
    invalidateFarmer(fid);
    res.json(await get(db, "SELECT * FROM fields WHERE id=? AND farmer_id = ? AND deleted_at IS NULL", [id, fid]));
  } catch (e) { next(e); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const id = Number(req.params.id);
    await requireField(db, id, fid);
    await run(db, "UPDATE fields SET deleted_at = NOW() WHERE id=? AND farmer_id = ? AND deleted_at IS NULL", [id, fid]);
    invalidateFarmer(fid);
    res.json({ deleted: true, id });
  } catch (e) { next(e); }
});

module.exports = router;
