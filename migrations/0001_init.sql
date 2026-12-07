-- 0001_init: the site's six tables (backend-contract.md).
-- Pasted letters and job descriptions are never written here or anywhere:
-- they live in memory for the length of one /api/check call.

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  google_sub TEXT UNIQUE NOT NULL,
  email TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_counts (
  scope TEXT NOT NULL,          -- 'visitor' | 'account'
  scope_id TEXT NOT NULL,       -- fingerprint hash or user id
  period_key TEXT NOT NULL,     -- '2026-12-18' for daily, '2026-12' for monthly
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (scope, scope_id, period_key)
);
CREATE INDEX IF NOT EXISTS idx_usage_scope_period ON usage_counts (scope, period_key);

CREATE TABLE IF NOT EXISTS plans (
  tier TEXT PRIMARY KEY,
  allowance INTEGER NOT NULL,
  billing_period TEXT NOT NULL,
  price_cents INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  provider_ref TEXT UNIQUE NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL,
  period_end TEXT,
  event_id TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ip_hash TEXT
);

-- Seed: the numbers the Worker enforces (backend-contract.md).
INSERT OR REPLACE INTO plans (tier, allowance, billing_period, price_cents) VALUES
  ('anonymous', 2, 'day', 0),
  ('free', 60, 'month', 0),
  ('pro_monthly', 120, 'month', 900),
  ('pro_yearly', 120, 'month', 9000);
