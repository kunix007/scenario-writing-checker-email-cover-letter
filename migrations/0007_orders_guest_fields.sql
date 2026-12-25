-- 0007_orders_guest_fields: the orders table learns the fields the new
-- checkout and webhook flow needs. A guest order has no user yet (NULL
-- user_id, the buyer's email instead); checkout keeps the page the buyer
-- came from (return_to) and a created_at stamp for the 7-day retention
-- sweep of unconverted checkout rows. SQLite cannot ALTER these in place,
-- so the table is rebuilt and its rows carried over.
CREATE TABLE orders_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  email TEXT,
  provider_ref TEXT UNIQUE NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL,
  period_end TEXT,
  event_id TEXT UNIQUE,
  return_to TEXT,
  created_at TEXT
);
INSERT INTO orders_new (id, user_id, email, provider_ref, tier, status, period_end, event_id, return_to, created_at)
  SELECT id, user_id, NULL, provider_ref, tier, status, period_end, event_id, NULL, NULL FROM orders;
DROP TABLE orders;
ALTER TABLE orders_new RENAME TO orders;
