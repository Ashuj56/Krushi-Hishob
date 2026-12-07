/**
 * db.js — Supabase PostgreSQL via `pg` Pool.
 * Uses DATABASE_URL (or SUPABASE_DB_URL) from environment / .env.
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { Pool } = require("pg");

let _pool = null;
let _initPromise = null;

function sanitizeDbUrl(rawUrl) {
  let url = (rawUrl || "").trim().replace(/^["']|["']$/g, "");
  try {
    // Valid URL as-is
    new URL(url);
    return url;
  } catch (_) {
    // Handle unescaped special characters in password (e.g. @, #, /, ?, :)
    const protoIdx = url.indexOf("://");
    const lastAtIdx = url.lastIndexOf("@");
    if (protoIdx !== -1 && lastAtIdx > protoIdx) {
      const proto = url.slice(0, protoIdx + 3);
      const userInfo = url.slice(protoIdx + 3, lastAtIdx);
      const hostPart = url.slice(lastAtIdx + 1);
      const colonIdx = userInfo.indexOf(":");
      if (colonIdx !== -1) {
        const user = userInfo.slice(0, colonIdx);
        const pass = userInfo.slice(colonIdx + 1);
        const encoded = `${proto}${user}:${encodeURIComponent(pass)}@${hostPart}`;
        new URL(encoded); // verify valid now
        return encoded;
      }
    }
    throw new Error(
      "Invalid DATABASE_URL format. Make sure there are no spaces or brackets around the password, e.g. postgresql://postgres.ref:password@aws-0-region.pooler.supabase.com:6543/postgres"
    );
  }
}

function getConnectionString() {
  const url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (!url) {
    throw new Error(
      "Missing DATABASE_URL (or SUPABASE_DB_URL). Set your Supabase PostgreSQL connection string in backend/.env or your host environment variables."
    );
  }
  return sanitizeDbUrl(url);
}

/** Convert SQLite-style `?` placeholders to PostgreSQL `$1, $2, ...`. */
function toPgParams(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

async function initDb() {
  const connectionString = getConnectionString();
  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  _pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 15,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
  });

  // Ensure schema exists in Supabase PostgreSQL
  await _pool.query(`
    CREATE TABLE IF NOT EXISTS farmers (
      id          SERIAL PRIMARY KEY,
      phone       TEXT UNIQUE NOT NULL,
      pin         TEXT NOT NULL DEFAULT '1234',
      name        TEXT NOT NULL DEFAULT 'Farmer',
      rate_per_kg DOUBLE PRECISION NOT NULL DEFAULT 10,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS labourers (
      id         SERIAL PRIMARY KEY,
      farmer_id  INTEGER NOT NULL DEFAULT 1 REFERENCES farmers(id) ON DELETE CASCADE,
      name       TEXT NOT NULL,
      phone      TEXT NOT NULL DEFAULT '',
      notes      TEXT NOT NULL DEFAULT '',
      is_active  INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS fields (
      id         SERIAL PRIMARY KEY,
      farmer_id  INTEGER NOT NULL DEFAULT 1 REFERENCES farmers(id) ON DELETE CASCADE,
      name       TEXT NOT NULL,
      area_acres DOUBLE PRECISION,
      notes      TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS picking_entries (
      id           SERIAL PRIMARY KEY,
      farmer_id    INTEGER NOT NULL DEFAULT 1 REFERENCES farmers(id) ON DELETE CASCADE,
      entry_date   TEXT NOT NULL,
      labourer_id  INTEGER NOT NULL REFERENCES labourers(id) ON DELETE CASCADE,
      field_id     INTEGER NOT NULL REFERENCES fields(id) ON DELETE CASCADE,
      weight_kg    DOUBLE PRECISION NOT NULL CHECK(weight_kg > 0),
      rate_per_kg  DOUBLE PRECISION NOT NULL CHECK(rate_per_kg >= 0),
      amount       DOUBLE PRECISION NOT NULL CHECK(amount >= 0),
      notes        TEXT NOT NULL DEFAULT '',
      client_tx_id TEXT UNIQUE,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at   TIMESTAMPTZ DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id           SERIAL PRIMARY KEY,
      farmer_id    INTEGER NOT NULL DEFAULT 1 REFERENCES farmers(id) ON DELETE CASCADE,
      payment_date TEXT NOT NULL,
      labourer_id  INTEGER NOT NULL REFERENCES labourers(id) ON DELETE CASCADE,
      amount       DOUBLE PRECISION NOT NULL CHECK(amount > 0),
      method       TEXT NOT NULL DEFAULT 'Cash',
      notes        TEXT NOT NULL DEFAULT '',
      client_tx_id TEXT UNIQUE,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at   TIMESTAMPTZ DEFAULT NULL
    );

    -- Add hardening columns safely to existing tables if upgrading
    ALTER TABLE labourers       ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ DEFAULT NULL;
    ALTER TABLE fields          ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ DEFAULT NULL;
    ALTER TABLE picking_entries ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ DEFAULT NULL;
    ALTER TABLE picking_entries ADD COLUMN IF NOT EXISTS client_tx_id TEXT UNIQUE;
    ALTER TABLE payments        ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ DEFAULT NULL;
    ALTER TABLE payments        ADD COLUMN IF NOT EXISTS client_tx_id TEXT UNIQUE;

    -- Composite & tenant indexes for 1,000+ concurrent users
    CREATE INDEX IF NOT EXISTS idx_farmers_phone    ON farmers(phone);
    CREATE INDEX IF NOT EXISTS idx_pick_fid_date    ON picking_entries(farmer_id, entry_date DESC);
    CREATE INDEX IF NOT EXISTS idx_pay_fid_date     ON payments(farmer_id, payment_date DESC);
    CREATE INDEX IF NOT EXISTS idx_pick_date        ON picking_entries(entry_date);
    CREATE INDEX IF NOT EXISTS idx_pick_labourer    ON picking_entries(labourer_id);
    CREATE INDEX IF NOT EXISTS idx_pick_field       ON picking_entries(field_id);
    CREATE INDEX IF NOT EXISTS idx_pick_fid         ON picking_entries(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_pay_date         ON payments(payment_date);
    CREATE INDEX IF NOT EXISTS idx_pay_labourer     ON payments(labourer_id);
    CREATE INDEX IF NOT EXISTS idx_pay_fid          ON payments(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_lab_fid          ON labourers(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_field_fid        ON fields(farmer_id);
  `);

  return _pool;
}

async function getDb() {
  if (!_initPromise) {
    _initPromise = initDb().catch((err) => {
      _initPromise = null;
      throw err;
    });
  }
  return _initPromise;
}

// No-op kept for backwards compatibility; Postgres persists automatically.
function persist() {}

// ─── Async Query Wrappers ─────────────────────────────────────────────────────

async function all(db, sql, params = []) {
  const res = await db.query(toPgParams(sql), params);
  return res.rows;
}

async function get(db, sql, params = []) {
  const rows = await all(db, sql, params);
  return rows[0];
}

async function run(db, sql, params = []) {
  let pgSql = toPgParams(sql).trim();
  const isInsert = /^\s*INSERT\s+/i.test(pgSql);
  if (isInsert && !/\bRETURNING\b/i.test(pgSql)) {
    pgSql += " RETURNING id";
  }
  const res = await db.query(pgSql, params);
  const row = res.rows && res.rows[0] ? res.rows[0] : null;
  return {
    lastInsertRowid: row ? row.id : null,
    row,
    rows: res.rows || [],
    rowCount: res.rowCount,
  };
}

// ─── Domain helpers with Farmer ID Scoping ────────────────────────────────────

async function getRate(db, farmerId = 1) {
  const row = await get(db, "SELECT rate_per_kg FROM farmers WHERE id = ?", [farmerId]);
  if (row) return parseFloat(row.rate_per_kg);
  const fallback = await get(db, "SELECT value FROM settings WHERE key = 'rate_per_kg'");
  return fallback ? parseFloat(fallback.value) : 10;
}

async function requireLabourer(db, id, farmerId = 1) {
  const row = await get(
    db,
    "SELECT id, name FROM labourers WHERE id = ? AND farmer_id = ? AND deleted_at IS NULL",
    [id, farmerId]
  );
  if (!row) {
    const e = new Error("Labourer not found");
    e.status = 404;
    throw e;
  }
  return row;
}

async function requireField(db, id, farmerId = 1) {
  const row = await get(
    db,
    "SELECT id, name FROM fields WHERE id = ? AND farmer_id = ? AND deleted_at IS NULL",
    [id, farmerId]
  );
  if (!row) {
    const e = new Error("Field not found");
    e.status = 404;
    throw e;
  }
  return row;
}

function getFarmerId(req) {
  const idHeader = req.headers["x-farmer-id"] || req.query.farmer_id || (req.body && req.body.farmer_id);
  const parsed = parseInt(idHeader, 10);
  return !isNaN(parsed) && parsed > 0 ? parsed : 1;
}

module.exports = {
  getDb,
  persist,
  all,
  get,
  run,
  getRate,
  requireLabourer,
  requireField,
  getFarmerId,
};
