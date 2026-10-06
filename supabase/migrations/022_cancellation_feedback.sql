-- ============================================================
-- CANCELLATION SURVEY + RETENTION OFFERS
-- Why owners leave, which offer they saw and what they did.
-- Written by the server; read only from /admin (service role).
-- Also remember a scheduled cancellation / pause from Stripe.
-- ============================================================

CREATE TABLE IF NOT EXISTS cancellation_feedback (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  owner_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason       TEXT NOT NULL CHECK (reason IN ('too_expensive', 'not_using', 'too_complicated', 'missing_features', 'switched', 'closing', 'other')),
  comment      TEXT,
  offer        TEXT CHECK (offer IN ('discount_50_3m', 'pause_1m', 'setup_help')),
  outcome      TEXT NOT NULL CHECK (outcome IN ('accepted_offer', 'cancelled')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cancellation_feedback_created ON cancellation_feedback(created_at DESC);

ALTER TABLE cancellation_feedback ENABLE ROW LEVEL SECURITY;
-- No policies: only the server reads and writes it.

ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS cancel_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS paused_until  TIMESTAMPTZ;
