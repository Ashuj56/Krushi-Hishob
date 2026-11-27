/**
 * db.js — SQLite via sql.js (pure WASM, no C++ build needed).
 * Enhanced with Farmer Mobile Number + 4-digit PIN Authentication.
 */
const path = require("path");
const fs   = require("fs");

const DB_PATH = path.join(__dirname, "..", "cottonhishob.db");

let SQL  = null;   // sql.js module (loaded once)
let _db  = null;   // the in-memory Database object

/** Load sql.js WASM module (once). */
async function initSql() {
  if (SQL) return SQL;
  const initSqlJs = require("sql.js");
  SQL = await initSqlJs();
  return SQL;
}

/** Persist current in-memory DB to disk. */
function persist(db, dbPath = DB_PATH) {
  const data = db.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
}

/** Check whether the existing DB on disk has the new schema (id column in farmers). */
function isSchemaCompatible(dbPath) {
  try {
    const SqlJsSync = require("sql.js");
    // We only need a quick synchronous peek — use execSync via Node child_process.
    // Actually sql.js is always async init. Instead we just check column names after init.
    return true; // deferred to openDb below
  } catch (_) {
    return false;
  }
}

/** Open or create the DB, run schema, return db instance. */
async function openDb(dbPath = DB_PATH) {
  const SqlJs = await initSql();

  let db;
  if (fs.existsSync(dbPath)) {
    const filebuf = fs.readFileSync(dbPath);
    db = new SqlJs.Database(filebuf);

    // ── Schema compatibility guard ──────────────────────────────────────────
    // Check whether the farmers table has an `id` INTEGER PK column.
    // If not (old schema used `pin` as PK), drop the file and start fresh.
    db.pragma = (s) => db.run(`PRAGMA ${s}`);
    let hasIdCol = false;
    try {
      const rows = db.exec("PRAGMA table_info(farmers)");
      if (rows.length && rows[0].values) {
        hasIdCol = rows[0].values.some(r => r[1] === "id");
      }
    } catch (_) {}

    if (!hasIdCol) {
      console.warn("[KrushiHishob] Old DB schema detected — resetting database for new auth system.");
      db.close();
      fs.renameSync(dbPath, dbPath + ".bak_" + Date.now());
      db = new SqlJs.Database();
    }
  } else {
    db = new SqlJs.Database();
  }

  db.pragma = (s) => db.run(`PRAGMA ${s}`);
  db.pragma("foreign_keys = ON");
  db.pragma("journal_mode = MEMORY");

  db.exec(`
    CREATE TABLE IF NOT EXISTS farmers (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      phone       TEXT UNIQUE,
      pin         TEXT NOT NULL DEFAULT '1234',
      name        TEXT NOT NULL DEFAULT 'Farmer',
      rate_per_kg REAL NOT NULL DEFAULT 10,
      created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS labourers (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id  INTEGER NOT NULL DEFAULT 1,
      name       TEXT NOT NULL,
      phone      TEXT NOT NULL DEFAULT '',
      notes      TEXT NOT NULL DEFAULT '',
      is_active  INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS fields (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id  INTEGER NOT NULL DEFAULT 1,
      name       TEXT NOT NULL,
      area_acres REAL,
      notes      TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS picking_entries (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id    INTEGER NOT NULL DEFAULT 1,
      entry_date   TEXT    NOT NULL,
      labourer_id  INTEGER NOT NULL,
      field_id     INTEGER NOT NULL,
      weight_kg    REAL    NOT NULL CHECK(weight_kg > 0),
      rate_per_kg  REAL    NOT NULL CHECK(rate_per_kg >= 0),
      amount       REAL    NOT NULL CHECK(amount >= 0),
      notes        TEXT    NOT NULL DEFAULT '',
      created_at   TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (labourer_id) REFERENCES labourers(id) ON DELETE CASCADE,
      FOREIGN KEY (field_id)    REFERENCES fields(id)    ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id    INTEGER NOT NULL DEFAULT 1,
      payment_date TEXT    NOT NULL,
      labourer_id  INTEGER NOT NULL,
      amount       REAL    NOT NULL CHECK(amount > 0),
      method       TEXT    NOT NULL DEFAULT 'Cash',
      notes        TEXT    NOT NULL DEFAULT '',
      created_at   TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (labourer_id) REFERENCES labourers(id) ON DELETE CASCADE
    );
  `);

  // Auto-migration support if previous tables had older schema
  try { db.exec("ALTER TABLE farmers ADD COLUMN phone TEXT"); } catch (_) {}
  try { db.exec("ALTER TABLE labourers ADD COLUMN farmer_id INTEGER NOT NULL DEFAULT 1"); } catch (_) {}
  try { db.exec("ALTER TABLE fields ADD COLUMN farmer_id INTEGER NOT NULL DEFAULT 1"); } catch (_) {}
  try { db.exec("ALTER TABLE picking_entries ADD COLUMN farmer_id INTEGER NOT NULL DEFAULT 1"); } catch (_) {}
  try { db.exec("ALTER TABLE payments ADD COLUMN farmer_id INTEGER NOT NULL DEFAULT 1"); } catch (_) {}

  // Safe index creation
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_farmers_phone ON farmers(phone)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_pick_date     ON picking_entries(entry_date)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_pick_labourer ON picking_entries(labourer_id)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_pick_field    ON picking_entries(field_id)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_pick_fid      ON picking_entries(farmer_id)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_pay_date      ON payments(payment_date)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_pay_labourer  ON payments(labourer_id)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_pay_fid       ON payments(farmer_id)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_lab_fid       ON labourers(farmer_id)"); } catch (_) {}
  try { db.exec("CREATE INDEX IF NOT EXISTS idx_field_fid     ON fields(farmer_id)"); } catch (_) {}

  persist(db, dbPath);
  return db;
}

// ─── Query wrappers ──────────────────────────────────────────────────────────

function all(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function get(db, sql, params = []) {
  return all(db, sql, params)[0];
}

function run(db, sql, params = []) {
  db.run(sql, params);
  const idRow = get(db, "SELECT last_insert_rowid() AS id");
  return { lastInsertRowid: idRow ? idRow.id : null };
}

// ─── Singleton ────────────────────────────────────────────────────────────────
let _dbPromise = null;
function getDb() {
  if (!_dbPromise) _dbPromise = openDb();
  return _dbPromise;
}

// ─── Domain helpers with Farmer ID Scoping ──────────────────────────────────
function getRate(db, farmerId = 1) {
  const row = get(db, "SELECT rate_per_kg FROM farmers WHERE id = ?", [farmerId]);
  if (row) return parseFloat(row.rate_per_kg);
  const fallback = get(db, "SELECT value FROM settings WHERE key = 'rate_per_kg'");
  return fallback ? parseFloat(fallback.value) : 10;
}

function requireLabourer(db, id, farmerId = 1) {
  const row = get(db, "SELECT id FROM labourers WHERE id = ? AND farmer_id = ?", [id, farmerId]);
  if (!row) { const e = new Error("Labourer not found"); e.status = 404; throw e; }
  return row;
}

function requireField(db, id, farmerId = 1) {
  const row = get(db, "SELECT id FROM fields WHERE id = ? AND farmer_id = ?", [id, farmerId]);
  if (!row) { const e = new Error("Field not found"); e.status = 404; throw e; }
  return row;
}

function getFarmerId(req) {
  const idHeader = req.headers["x-farmer-id"] || req.query.farmer_id || (req.body && req.body.farmer_id);
  const parsed = parseInt(idHeader, 10);
  return !isNaN(parsed) && parsed > 0 ? parsed : 1;
}

module.exports = { getDb, persist, DB_PATH, all, get, run, getRate, requireLabourer, requireField, getFarmerId };
