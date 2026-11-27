const { Router } = require("express");
const { getDb, all, get, run, persist, requireField, getFarmerId } = require("../db");

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const db   = await getDb();
    const fid  = getFarmerId(req);
    const sql  = `
      SELECT f.id, f.name, f.area_acres, f.notes, f.created_at,
             COALESCE(SUM(pe.weight_kg),0) AS total_kg,
             COALESCE(SUM(pe.amount),0)    AS total_earnings,
             COUNT(pe.id)                  AS entry_count
      FROM fields f
      LEFT JOIN picking_entries pe ON pe.field_id = f.id AND pe.farmer_id = ?
      WHERE f.farmer_id = ?
      GROUP BY f.id
      ORDER BY f.name ASC
    `;
    const rows = all(db, sql, [fid, fid]);
    res.json(rows.map(r => ({
      ...r,
      total_kg:       Math.round(r.total_kg * 100) / 100,
      total_earnings: Math.round(r.total_earnings * 100) / 100,
    })));
  } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name) return res.status(422).json({ detail: "Field name cannot be empty" });
    const area = req.body.area_acres != null ? (parseFloat(req.body.area_acres) || null) : null;

    const db = await getDb();
    const fid = getFarmerId(req);
    const { lastInsertRowid } = run(db,
      "INSERT INTO fields (farmer_id, name, area_acres, notes) VALUES (?, ?, ?, ?)",
      [fid, name, area, (req.body.notes || "").trim()]
    );
    persist(db);
    const row = get(db, "SELECT * FROM fields WHERE id=? AND farmer_id = ?", [lastInsertRowid, fid]);
    res.status(201).json({ ...row, total_kg: 0, total_earnings: 0, entry_count: 0 });
  } catch (e) { next(e); }
});

router.put("/:id", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const id = Number(req.params.id);
    const ex = get(db, "SELECT * FROM fields WHERE id=? AND farmer_id = ?", [id, fid]);
    if (!ex) return res.status(404).json({ detail: "Field not found" });

    const name  = req.body.name       != null ? req.body.name.trim() : ex.name;
    if (!name) return res.status(422).json({ detail: "Field name cannot be empty" });
    const area  = req.body.area_acres != null ? (parseFloat(req.body.area_acres) || null) : ex.area_acres;
    const notes = req.body.notes      != null ? req.body.notes.trim() : ex.notes;

    run(db, "UPDATE fields SET name=?,area_acres=?,notes=? WHERE id=? AND farmer_id = ?", [name, area, notes, id, fid]);
    persist(db);
    res.json(get(db, "SELECT * FROM fields WHERE id=? AND farmer_id = ?", [id, fid]));
  } catch (e) { next(e); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const id = Number(req.params.id);
    requireField(db, id, fid);
    run(db, "DELETE FROM fields WHERE id=? AND farmer_id = ?", [id, fid]);
    persist(db);
    res.json({ deleted: true, id });
  } catch (e) { next(e); }
});

module.exports = router;
