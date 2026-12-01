-- Run this in Supabase Dashboard → SQL Editor (optional: the backend also auto-creates these on startup)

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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fields (
  id         SERIAL PRIMARY KEY,
  farmer_id  INTEGER NOT NULL DEFAULT 1 REFERENCES farmers(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  area_acres DOUBLE PRECISION,
  notes      TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id           SERIAL PRIMARY KEY,
  farmer_id    INTEGER NOT NULL DEFAULT 1 REFERENCES farmers(id) ON DELETE CASCADE,
  payment_date TEXT NOT NULL,
  labourer_id  INTEGER NOT NULL REFERENCES labourers(id) ON DELETE CASCADE,
  amount       DOUBLE PRECISION NOT NULL CHECK(amount > 0),
  method       TEXT NOT NULL DEFAULT 'Cash',
  notes        TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_farmers_phone ON farmers(phone);
CREATE INDEX IF NOT EXISTS idx_pick_date     ON picking_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_pick_labourer ON picking_entries(labourer_id);
CREATE INDEX IF NOT EXISTS idx_pick_field    ON picking_entries(field_id);
CREATE INDEX IF NOT EXISTS idx_pick_fid      ON picking_entries(farmer_id);
CREATE INDEX IF NOT EXISTS idx_pay_date      ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_pay_labourer  ON payments(labourer_id);
CREATE INDEX IF NOT EXISTS idx_pay_fid       ON payments(farmer_id);
CREATE INDEX IF NOT EXISTS idx_lab_fid       ON labourers(farmer_id);
CREATE INDEX IF NOT EXISTS idx_field_fid     ON fields(farmer_id);
