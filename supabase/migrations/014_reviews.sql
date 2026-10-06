-- ============================================================
-- REVIEWS FLOW
-- After the appointment the customer gets an email with a private link
-- (/resena/<token>) to rate it, no login needed. Logged-in customers can
-- also rate past appointments from "Mis citas". One review per appointment.
-- Reviews can only be created through the RPCs below.
-- ============================================================

-- Name shown publicly ("Laura G."); customers' full data stays private.
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS author_name TEXT;

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS review_request_sent_at TIMESTAMPTZ;

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS ask_for_reviews BOOLEAN NOT NULL DEFAULT true;

-- Tokens live in their own table with no policies: not even the business can
-- read them (otherwise staff could write reviews on behalf of customers).
CREATE TABLE IF NOT EXISTS review_tokens (
  appointment_id UUID PRIMARY KEY REFERENCES appointments(id) ON DELETE CASCADE,
  token          UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE review_tokens ENABLE ROW LEVEL SECURITY;

-- ── Policies ────────────────────────────────────────────────
DROP POLICY IF EXISTS "reviews_customer_insert" ON reviews;
DROP POLICY IF EXISTS "reviews_member_read" ON reviews;
DROP POLICY IF EXISTS "reviews_owner_update" ON reviews;
DROP POLICY IF EXISTS "reviews_customer_read" ON reviews;

-- Customers always see their own review, even if the business hid it.
CREATE POLICY "reviews_customer_read"
  ON reviews FOR SELECT
  USING (EXISTS (SELECT 1 FROM customers c WHERE c.id = reviews.customer_id AND c.user_id = auth.uid()));

CREATE POLICY "reviews_member_read"
  ON reviews FOR SELECT
  USING (is_business_member(business_id, 'employee'));

-- Owners can hide/show a review (is_public); nothing else is editable.
CREATE POLICY "reviews_owner_update"
  ON reviews FOR UPDATE
  USING (is_business_member(business_id, 'owner'))
  WITH CHECK (is_business_member(business_id, 'owner'));

REVOKE UPDATE ON reviews FROM authenticated;
GRANT UPDATE (is_public) ON reviews TO authenticated;

-- ── Helpers ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION review_author_name(p_name TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_name IS NULL OR btrim(p_name) = '' THEN 'Cliente'
    WHEN position(' ' IN btrim(p_name)) = 0 THEN btrim(p_name)
    ELSE split_part(btrim(p_name), ' ', 1) || ' ' ||
         upper(left(btrim(substr(btrim(p_name), position(' ' IN btrim(p_name)))), 1)) || '.'
  END
$$;

-- Server-side only (cron): returns the token for an appointment, creating it.
CREATE OR REPLACE FUNCTION get_or_create_review_token(p_appointment_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token UUID;
BEGIN
  INSERT INTO review_tokens (appointment_id) VALUES (p_appointment_id)
  ON CONFLICT (appointment_id) DO NOTHING;
  SELECT token INTO v_token FROM review_tokens WHERE appointment_id = p_appointment_id;
  RETURN v_token;
END;
$$;

REVOKE EXECUTE ON FUNCTION get_or_create_review_token(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_or_create_review_token(UUID) TO service_role;

-- What the review page shows. Empty if the token is unknown.
CREATE OR REPLACE FUNCTION get_review_context(p_token UUID)
RETURNS TABLE (
  business_name   TEXT,
  business_slug   TEXT,
  logo_url        TEXT,
  service_name    TEXT,
  employee_name   TEXT,
  start_time      TIMESTAMPTZ,
  customer_name   TEXT,
  can_review      BOOLEAN,
  existing_rating SMALLINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.name, b.slug, b.logo_url, s.name, e.name, a.start_time,
         split_part(c.name, ' ', 1),
         a.status NOT IN ('cancelled', 'no_show') AND a.start_time <= NOW() AND r.id IS NULL,
         r.rating
  FROM review_tokens t
  JOIN appointments a ON a.id = t.appointment_id
  JOIN businesses b   ON b.id = a.business_id
  JOIN customers c    ON c.id = a.customer_id
  LEFT JOIN services s  ON s.id = a.service_id
  LEFT JOIN employees e ON e.id = a.employee_id
  LEFT JOIN reviews r   ON r.appointment_id = a.id
  WHERE t.token = p_token
$$;

GRANT EXECUTE ON FUNCTION get_review_context(UUID) TO anon, authenticated;

CREATE OR REPLACE FUNCTION _insert_review(p_appointment_id UUID, p_rating SMALLINT, p_comment TEXT)
RETURNS reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apt    appointments;
  v_name   TEXT;
  v_review reviews;
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'INVALID: Elige de 1 a 5 estrellas.';
  END IF;

  SELECT * INTO v_apt FROM appointments WHERE id = p_appointment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: No encontramos esta cita.';
  END IF;
  IF v_apt.status IN ('cancelled', 'no_show') OR v_apt.start_time > NOW() THEN
    RAISE EXCEPTION 'INVALID: Solo puedes valorar citas a las que has ido.';
  END IF;
  IF EXISTS (SELECT 1 FROM reviews WHERE appointment_id = p_appointment_id) THEN
    RAISE EXCEPTION 'ALREADY_REVIEWED: Ya valoraste esta cita. ¡Gracias!';
  END IF;

  SELECT name INTO v_name FROM customers WHERE id = v_apt.customer_id;

  INSERT INTO reviews (business_id, appointment_id, customer_id, rating, comment, author_name)
  VALUES (
    v_apt.business_id, v_apt.id, v_apt.customer_id, p_rating,
    NULLIF(left(btrim(COALESCE(p_comment, '')), 1000), ''),
    review_author_name(v_name)
  )
  RETURNING * INTO v_review;

  RETURN v_review;
END;
$$;

REVOKE EXECUTE ON FUNCTION _insert_review(UUID, SMALLINT, TEXT) FROM PUBLIC, anon, authenticated;

-- From the email link (no login).
CREATE OR REPLACE FUNCTION submit_review_by_token(p_token UUID, p_rating SMALLINT, p_comment TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apt UUID;
BEGIN
  SELECT appointment_id INTO v_apt FROM review_tokens WHERE token = p_token;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Este enlace no es válido.';
  END IF;
  PERFORM _insert_review(v_apt, p_rating, p_comment);
END;
$$;

GRANT EXECUTE ON FUNCTION submit_review_by_token(UUID, SMALLINT, TEXT) TO anon, authenticated;

-- From "Mis citas" (logged in).
CREATE OR REPLACE FUNCTION submit_my_review(p_appointment_id UUID, p_rating SMALLINT, p_comment TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM appointments a
    JOIN customers c ON c.id = a.customer_id
    WHERE a.id = p_appointment_id AND c.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND: No encontramos esta cita.';
  END IF;
  PERFORM _insert_review(p_appointment_id, p_rating, p_comment);
END;
$$;

GRANT EXECUTE ON FUNCTION submit_my_review(UUID, SMALLINT, TEXT) TO authenticated;

-- Average and count over ALL public reviews (the page only lists the latest).
CREATE OR REPLACE FUNCTION business_rating(bid UUID)
RETURNS TABLE (avg_rating NUMERIC, review_count INTEGER)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ROUND(AVG(rating)::numeric, 1), COUNT(*)::int
  FROM reviews
  WHERE business_id = bid AND is_public
$$;

GRANT EXECUTE ON FUNCTION business_rating(UUID) TO anon, authenticated;
