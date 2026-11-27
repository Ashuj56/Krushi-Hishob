const { Router } = require("express");
const { getDb, all, get, run, persist, requireLabourer, getFarmerId } = require("../db");

const router = Router();

function fmt(r) {
  return {
    ...r,
    is_active:       Boolean(r.is_active),
    total_kg:        Math.round(r.total_kg * 100) / 100,
    total_earnings:  Math.round(r.total_earnings * 100) / 100,
    total_paid:      Math.round(r.total_paid * 100) / 100,
    pending_balance: Math.round((r.total_earnings - r.total_paid) * 100) / 100,
  };
}

router.get("/", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const inactive = req.query.include_inactive === "true";
    const where = inactive ? "WHERE l.farmer_id = ?" : "WHERE l.is_active = 1 AND l.farmer_id = ?";

    const sql = `
      SELECT l.id, l.name, l.phone, l.notes, l.is_active, l.created_at,
             COALESCE(pe.total_kg,0)       AS total_kg,
             COALESCE(pe.total_earnings,0) AS total_earnings,
             COALESCE(p.total_paid,0)      AS total_paid
      FROM labourers l
      LEFT JOIN (
        SELECT labourer_id, SUM(weight_kg) AS total_kg, SUM(amount) AS total_earnings
        FROM picking_entries WHERE farmer_id = ? GROUP BY labourer_id
      ) pe ON pe.labourer_id = l.id
      LEFT JOIN (
        SELECT labourer_id, SUM(amount) AS total_paid
        FROM payments WHERE farmer_id = ? GROUP BY labourer_id
      ) p ON p.labourer_id = l.id
      ${where}
      ORDER BY l.is_active DESC, l.name ASC
    `;

    const rows = all(db, sql, [fid, fid, fid]);
    res.json(rows.map(fmt));
  } catch (e) { next(e); }
});

router.post("/", async (req, res, next) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name) return res.status(422).json({ detail: "Labourer name cannot be empty" });

    const db = await getDb();
    const fid = getFarmerId(req);
    const { lastInsertRowid } = run(db,
      "INSERT INTO labourers (farmer_id, name, phone, notes) VALUES (?, ?, ?, ?)",
      [fid, name, (req.body.phone || "").trim(), (req.body.notes || "").trim()]
    );
    persist(db);

    const row = get(db, "SELECT * FROM labourers WHERE id = ? AND farmer_id = ?", [lastInsertRowid, fid]);
    res.status(201).json(fmt({
      ...row,
      total_kg: 0,
      total_earnings: 0,
      total_paid: 0,
    }));
  } catch (e) { next(e); }
});

router.put("/:id", async (req, res, next) => {
  try {
    const db  = await getDb();
    const fid = getFarmerId(req);
    const id  = Number(req.params.id);
    const ex  = get(db, "SELECT * FROM labourers WHERE id=? AND farmer_id = ?", [id, fid]);
    if (!ex) return res.status(404).json({ detail: "Labourer not found" });

    const name = req.body.name != null ? req.body.name.trim() : ex.name;
    if (!name) return res.status(422).json({ detail: "Labourer name cannot be empty" });
    const phone     = req.body.phone     != null ? req.body.phone.trim()      : ex.phone;
    const notes     = req.body.notes     != null ? req.body.notes.trim()      : ex.notes;
    const is_active = req.body.is_active != null ? (req.body.is_active ? 1:0) : ex.is_active;

    run(db, "UPDATE labourers SET name=?,phone=?,notes=?,is_active=? WHERE id=? AND farmer_id = ?",
        [name, phone, notes, is_active, id, fid]);
    persist(db);

    const row = get(db, "SELECT * FROM labourers WHERE id = ? AND farmer_id = ?", [id, fid]);
    res.json(fmt({
      ...row,
      total_kg: 0,
      total_earnings: 0,
      total_paid: 0,
    }));
  } catch (e) { next(e); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const db = await getDb();
    const fid = getFarmerId(req);
    const id = Number(req.params.id);
    requireLabourer(db, id, fid);
    run(db, "DELETE FROM labourers WHERE id=? AND farmer_id = ?", [id, fid]);
    persist(db);
    res.json({ deleted: true, id });
  } catch (e) { next(e); }
});

module.exports = router;
