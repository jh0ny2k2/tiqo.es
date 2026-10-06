-- ============================================================
-- PUSH NOTIFICATIONS
-- One row per device/browser where a user turned on notifications.
-- Sending happens server-side with the service role.
-- ============================================================

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions(user_id);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_own_read" ON push_subscriptions;
DROP POLICY IF EXISTS "push_own_delete" ON push_subscriptions;

CREATE POLICY "push_own_read"
  ON push_subscriptions FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "push_own_delete"
  ON push_subscriptions FOR DELETE
  USING (user_id = auth.uid());

-- Inserts go through this function so an endpoint moves to whoever is
-- signed in on that device now (shared phones, logouts).
CREATE OR REPLACE FUNCTION save_push_subscription(p_endpoint TEXT, p_p256dh TEXT, p_auth TEXT, p_user_agent TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_endpoint !~ '^https://' OR length(p_endpoint) > 1000 THEN
    RAISE EXCEPTION 'INVALID: Suscripción no válida.';
  END IF;

  INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  VALUES (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  ON CONFLICT (endpoint) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        user_agent = EXCLUDED.user_agent;
END;
$$;

REVOKE EXECUTE ON FUNCTION save_push_subscription(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION save_push_subscription(TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- Log push sends too (used to avoid duplicates).
ALTER TABLE notifications_log DROP CONSTRAINT IF EXISTS notifications_log_channel_check;
ALTER TABLE notifications_log ADD CONSTRAINT notifications_log_channel_check
  CHECK (channel IN ('email', 'whatsapp', 'sms', 'push'));
