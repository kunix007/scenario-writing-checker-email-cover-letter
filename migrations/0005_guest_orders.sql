-- 0005_guest_orders: a guest checkout has no account, so its order carries
-- the buyer's email (user_id now nullable) and a later Google sign-in with
-- the same address is matched server-side in activeOrder. SQLite cannot
-- drop the NOT NULL on a referenced column, so the table is rebuilt.
CREATE TABLE orders_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  email TEXT,
  provider_ref TEXT UNIQUE NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL,
  period_end TEXT,
  event_id TEXT UNIQUE
);

INSERT INTO orders_new (id, user_id, provider_ref, tier, status, period_end, event_id)
  SELECT id, user_id, provider_ref, tier, status, period_end, event_id FROM orders;

DROP TABLE orders;
ALTER TABLE orders_new RENAME TO orders;
