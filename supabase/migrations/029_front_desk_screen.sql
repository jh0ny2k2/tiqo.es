-- ============================================================
-- FRONT-DESK SCREEN (tablet at the counter)
-- A private, read-only link (/pantalla/<token>) so the tablet doesn't need
-- the owner's session. Regenerating the token revokes the old link.
-- Own table with RLS and no policies: only the server (service role)
-- can read or write it.
-- ============================================================

CREATE TABLE IF NOT EXISTS screen_tokens (
  business_id UUID PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  token       UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE screen_tokens ENABLE ROW LEVEL SECURITY;
