-- 0006_new_contract: the paid entitlement moves from server-side check
-- quotas to cloud line rewrites (Rewrite 150/month, Pro 600/month, billed
-- monthly or yearly). The free check runs in the visitor's browser and is
-- never metered, so the old check-quota tiers go away.

-- POST /api/rewrite meters per account (lower-cased email), one row per
-- calendar month. The letter and job text themselves are never stored:
-- only how many rewrites an account used.
CREATE TABLE IF NOT EXISTS rewrite_usage (
  email TEXT NOT NULL,          -- lower-cased account email
  period_start TEXT NOT NULL,   -- 'YYYY-MM-01', the month the count belongs to
  used INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (email, period_start)
);

-- The four paid tiers the pricing contract sells. allowance is cloud
-- rewrites per month; yearly tiers bill yearly and still meter monthly.
INSERT INTO plans (tier, allowance, billing_period, price_cents) VALUES
  ('rewrite_monthly', 150, 'month', 1200),
  ('rewrite_yearly', 150, 'year', 9600),
  ('pro_monthly', 600, 'month', 2400),
  ('pro_yearly', 600, 'year', 24000)
ON CONFLICT (tier) DO UPDATE SET
  allowance = excluded.allowance,
  billing_period = excluded.billing_period,
  price_cents = excluded.price_cents;

-- The old check quotas ('anonymous' 2/day, 'free' 60/mo, 'pro' 120/mo) are
-- read by no route any more; the free row stays as the zero-rewrite tier.
DELETE FROM plans WHERE tier IN ('anonymous', 'pro', 'free');
INSERT INTO plans (tier, allowance, billing_period, price_cents) VALUES
  ('free', 0, 'month', 0);
