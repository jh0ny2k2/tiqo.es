-- ============================================================
-- RATE LIMITS
-- Shared counters (Netlify runs many server instances, so they must live
-- in the database). Fixed windows: one row per bucket and window start.
-- Only the server (service role) can use them.
-- Also: a customer can't hoard a business's agenda (max 6 upcoming
-- active appointments per business). Requires 012.
-- ============================================================

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket        TEXT NOT NULL,
  window_start  TIMESTAMPTZ NOT NULL,
  hits          INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);

ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
-- No policies: not readable or writable through the public API.

/**
 * Counts one hit in every rule and says whether ALL of them still allow it.
 * p_rules: [{"bucket": "api:<key>:m", "limit": 60, "window": 60}, ...]
 * Returns the tightest rule: allowed, its limit, hits left and seconds to reset.
 */
CREATE OR REPLACE FUNCTION rate_limit_hit(p_rules JSONB)
RETURNS TABLE (allowed BOOLEAN, rule_limit INTEGER, remaining INTEGER, reset_seconds INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rule    JSONB;
  v_window  INTEGER;
  v_limit   INTEGER;
  v_start   TIMESTAMPTZ;
  v_hits    INTEGER;
  v_left    INTEGER;
  v_reset   INTEGER;
BEGIN
  allowed := true;
  remaining := NULL;

  FOR v_rule IN SELECT * FROM jsonb_array_elements(p_rules) LOOP
    v_window := (v_rule ->> 'window')::int;
    v_limit  := (v_rule ->> 'limit')::int;
    v_start  := to_timestamp(floor(extract(epoch FROM NOW()) / v_window) * v_window);

    INSERT INTO rate_limits (bucket, window_start, hits)
    VALUES (v_rule ->> 'bucket', v_start, 1)
    ON CONFLICT (bucket, window_start) DO UPDATE SET hits = rate_limits.hits + 1
    RETURNING hits INTO v_hits;

    v_left  := GREATEST(v_limit - v_hits, 0);
    v_reset := CEIL(extract(epoch FROM (v_start + make_interval(secs => v_window) - NOW())))::int;

    IF v_hits > v_limit THEN
      -- Blocked: report the rule that blocks for longest.
      IF allowed OR v_reset > reset_seconds THEN
        rule_limit := v_limit; remaining := 0; reset_seconds := v_reset;
      END IF;
      allowed := false;
    ELSIF allowed AND (remaining IS NULL OR v_left < remaining) THEN
      rule_limit := v_limit; remaining := v_left; reset_seconds := v_reset;
    END IF;
  END LOOP;

  -- Housekeeping: drop old windows now and then.
  IF random() < 0.02 THEN
    DELETE FROM rate_limits WHERE window_start < NOW() - INTERVAL '2 days';
  END IF;

  RETURN NEXT;
END;
$$;

REVOKE EXECUTE ON FUNCTION rate_limit_hit(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION rate_limit_hit(JSONB) TO service_role;

-- ── Customers can't hoard the agenda ─────────────────────────
CREATE OR REPLACE FUNCTION enforce_customer_booking_cap()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Staff and the API book on behalf of customers: no cap for them.
  IF COALESCE(auth.jwt() ->> 'role', '') = 'service_role'
     OR auth.uid() IS NULL
     OR is_business_member(NEW.business_id, 'employee')
  THEN
    RETURN NEW;
  END IF;

  IF (
    SELECT COUNT(*) FROM appointments
    WHERE business_id = NEW.business_id
      AND customer_id = NEW.customer_id
      AND status IN ('pending', 'confirmed')
      AND start_time > NOW()
  ) >= 6 THEN
    RAISE EXCEPTION 'TOO_MANY: Ya tienes 6 citas pendientes en este negocio. Cancela alguna o llama al negocio para reservar más.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_customer_booking_cap ON appointments;
CREATE TRIGGER trg_customer_booking_cap
  BEFORE INSERT ON appointments
  FOR EACH ROW EXECUTE FUNCTION enforce_customer_booking_cap();
