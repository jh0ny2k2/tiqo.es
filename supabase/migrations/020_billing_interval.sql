-- ============================================================
-- ANNUAL PLANS
-- Remember whether a subscription is paid monthly or yearly
-- (set by the Stripe webhook; used for MRR in /admin).
-- ============================================================

ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS billing_interval TEXT NOT NULL DEFAULT 'month';

ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_billing_interval_check;
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_billing_interval_check
  CHECK (billing_interval IN ('month', 'year'));
