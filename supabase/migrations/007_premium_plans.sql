-- ============================================================
-- PREMIUM PLANS: plan enforcement, branding, deposits, reminders,
-- multi-location and public API keys.
-- Requires 006_trial_period.sql.
-- ============================================================

-- ── New columns ────────────────────────────────────────────
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS brand_color            TEXT CHECK (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  ADD COLUMN IF NOT EXISTS deposit_amount         INTEGER NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
  ADD COLUMN IF NOT EXISTS stripe_account_id      TEXT,
  ADD COLUMN IF NOT EXISTS stripe_charges_enabled BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS reminder_email_sent_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reminder_phone_sent_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deposit_amount              INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS deposit_status              TEXT NOT NULL DEFAULT 'none'
                             CHECK (deposit_status IN ('none','pending','paid','refunded')),
  ADD COLUMN IF NOT EXISTS stripe_checkout_session_id  TEXT;

CREATE INDEX IF NOT EXISTS idx_appointments_reminders
  ON appointments(start_time) WHERE status IN ('pending','confirmed');

-- Owners must not be able to change Stripe Connect state themselves
-- (only the server, via service role, writes these). A column-level REVOKE
-- would be ignored because Supabase grants table-level UPDATE.
CREATE OR REPLACE FUNCTION protect_business_stripe_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- auth.jwt() is NULL for direct SQL (dashboard/migrations): allow those.
  IF auth.jwt() IS NOT NULL AND COALESCE(auth.jwt() ->> 'role', '') <> 'service_role' THEN
    NEW.stripe_account_id      := OLD.stripe_account_id;
    NEW.stripe_charges_enabled := OLD.stripe_charges_enabled;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_businesses_protect_stripe ON businesses;
CREATE TRIGGER trg_businesses_protect_stripe
  BEFORE UPDATE ON businesses
  FOR EACH ROW EXECUTE FUNCTION protect_business_stripe_columns();

-- ── Effective plan ─────────────────────────────────────────
-- A plan belongs to the owner: the best active subscription across all
-- of the owner's businesses (locations) applies to every one of them.
-- Returns 'business' | 'pro' | 'free' (trial still running) | 'expired'.
CREATE OR REPLACE FUNCTION business_effective_plan(bid UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT s.plan
    FROM subscriptions s
    JOIN businesses b ON b.id = s.business_id
    WHERE b.owner_id = (SELECT owner_id FROM businesses WHERE id = bid)
      AND (
        (s.plan IN ('pro','business') AND s.status IN ('active','past_due'))
        OR (s.plan = 'free' AND s.current_period_end > NOW())
      )
    ORDER BY CASE s.plan WHEN 'business' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END DESC
    LIMIT 1
  ), 'expired');
$$;

GRANT EXECUTE ON FUNCTION business_effective_plan(UUID) TO anon, authenticated;

-- ── Employee limit (trial: 1 active professional) ──────────
CREATE OR REPLACE FUNCTION enforce_employee_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan  TEXT;
  v_count INTEGER;
BEGIN
  IF NOT NEW.is_active THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.is_active THEN
    RETURN NEW;
  END IF;

  v_plan := business_effective_plan(NEW.business_id);
  IF v_plan IN ('pro','business') THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO v_count
  FROM employees
  WHERE business_id = NEW.business_id AND is_active AND id <> NEW.id;

  IF v_count >= 1 THEN
    RAISE EXCEPTION 'PLAN_LIMIT: Tu plan solo permite 1 profesional activo. Pásate a Pro para añadir más.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_employees_plan_limit ON employees;
CREATE TRIGGER trg_employees_plan_limit
  BEFORE INSERT OR UPDATE OF is_active ON employees
  FOR EACH ROW EXECUTE FUNCTION enforce_employee_limit();

-- ── create_business: first business gets the trial; extra ──
-- locations require the Business plan (max 3 in total).
CREATE OR REPLACE FUNCTION create_business(
  p_name        TEXT,
  p_slug        TEXT,
  p_phone       TEXT DEFAULT NULL,
  p_address     TEXT DEFAULT NULL,
  p_city        TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_category    TEXT DEFAULT 'barbershop'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id  UUID;
  v_biz_id   UUID;
  v_slug     TEXT;
  v_owned    INTEGER;
  v_existing UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT COUNT(*), MIN(id::text)::uuid INTO v_owned, v_existing
  FROM businesses WHERE owner_id = v_user_id;

  IF v_owned > 0 THEN
    IF business_effective_plan(v_existing) <> 'business' THEN
      RAISE EXCEPTION 'PLAN_LIMIT: Necesitas el plan Business para añadir más locales.';
    END IF;
    IF v_owned >= 3 THEN
      RAISE EXCEPTION 'PLAN_LIMIT: El plan Business incluye hasta 3 locales.';
    END IF;
  END IF;

  v_slug := p_slug;
  IF EXISTS (SELECT 1 FROM businesses WHERE slug = v_slug) THEN
    v_slug := v_slug || '-' || EXTRACT(EPOCH FROM NOW())::BIGINT;
  END IF;

  INSERT INTO businesses (owner_id, name, slug, phone, address, city, description, category)
  VALUES (v_user_id, p_name, v_slug, p_phone, p_address, p_city, p_description, p_category)
  RETURNING id INTO v_biz_id;

  INSERT INTO business_members (business_id, user_id, role)
  VALUES (v_biz_id, v_user_id, 'owner');

  INSERT INTO business_hours (business_id, day_of_week, open_time, close_time, is_closed)
  VALUES
    (v_biz_id, 0, '09:00', '19:00', true),
    (v_biz_id, 1, '09:00', '19:00', false),
    (v_biz_id, 2, '09:00', '19:00', false),
    (v_biz_id, 3, '09:00', '19:00', false),
    (v_biz_id, 4, '09:00', '19:00', false),
    (v_biz_id, 5, '09:00', '19:00', false),
    (v_biz_id, 6, '09:00', '14:00', false);

  -- Only the first business gets a trial; extra locations ride on the
  -- owner's Business subscription (see business_effective_plan).
  INSERT INTO subscriptions (business_id, plan, status, current_period_start, current_period_end)
  VALUES (
    v_biz_id, 'free', 'active', NOW(),
    CASE WHEN v_owned = 0 THEN NOW() + INTERVAL '30 days' ELSE NOW() END
  );

  RETURN json_build_object('id', v_biz_id, 'slug', v_slug);
END;
$$;

REVOKE ALL ON FUNCTION create_business(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_business(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ── create_appointment_safely: authorization, plan check, ──
-- server-side price and deposit handling.
CREATE OR REPLACE FUNCTION create_appointment_safely(
  p_business_id   UUID,
  p_employee_id   UUID,
  p_service_id    UUID,
  p_customer_id   UUID,
  p_start_time    TIMESTAMPTZ,
  p_end_time      TIMESTAMPTZ,
  p_price         INTEGER,
  p_notes         TEXT DEFAULT NULL
)
RETURNS appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_appointment  appointments;
  v_locked_count INTEGER;
  v_is_service   BOOLEAN := COALESCE(auth.jwt() ->> 'role', '') = 'service_role';
  v_is_member    BOOLEAN;
  v_plan         TEXT;
  v_price        INTEGER;
  v_duration     INTEGER;
  v_deposit      INTEGER := 0;
  v_status       TEXT := 'confirmed';
  v_biz          businesses;
BEGIN
  v_is_member := is_business_member(p_business_id, 'employee');

  IF NOT v_is_service AND NOT v_is_member AND NOT EXISTS (
    SELECT 1 FROM customers
    WHERE id = p_customer_id AND business_id = p_business_id AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: No puedes reservar en nombre de otro cliente.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM customers WHERE id = p_customer_id AND business_id = p_business_id)
     OR NOT EXISTS (SELECT 1 FROM employees WHERE id = p_employee_id AND business_id = p_business_id AND is_active)
  THEN
    RAISE EXCEPTION 'INVALID: Datos de la reserva no válidos.';
  END IF;

  SELECT price, duration_minutes INTO v_price, v_duration
  FROM services
  WHERE id = p_service_id AND business_id = p_business_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID: Servicio no disponible.';
  END IF;

  v_plan := business_effective_plan(p_business_id);
  IF v_plan = 'expired' THEN
    RAISE EXCEPTION 'BUSINESS_INACTIVE: Este negocio no acepta reservas online ahora mismo.';
  END IF;

  -- Staff may set a custom price; customers always pay the catalogue price.
  IF NOT (v_is_member OR v_is_service) THEN
    p_price := v_price;
  END IF;

  -- Deposits only apply to customer self-bookings on the Business plan.
  SELECT * INTO v_biz FROM businesses WHERE id = p_business_id;
  IF NOT (v_is_member OR v_is_service)
     AND v_plan = 'business'
     AND v_biz.deposit_amount > 0
     AND v_biz.stripe_charges_enabled
  THEN
    v_deposit := LEAST(v_biz.deposit_amount, v_price);
    IF v_deposit > 0 THEN
      v_status := 'pending';
    END IF;
  END IF;

  PERFORM id FROM appointments
  WHERE employee_id = p_employee_id
    AND status NOT IN ('cancelled')
    AND tstzrange(start_time, end_time, '[)') && tstzrange(p_start_time, p_end_time, '[)')
  FOR UPDATE;
  GET DIAGNOSTICS v_locked_count = ROW_COUNT;
  IF v_locked_count > 0 THEN
    RAISE EXCEPTION 'SLOT_TAKEN: Este horario ya no está disponible.';
  END IF;

  INSERT INTO appointments (
    business_id, employee_id, service_id, customer_id,
    start_time, end_time, price, notes, status,
    deposit_amount, deposit_status
  ) VALUES (
    p_business_id, p_employee_id, p_service_id, p_customer_id,
    p_start_time, p_end_time, p_price, p_notes, v_status,
    v_deposit, CASE WHEN v_deposit > 0 THEN 'pending' ELSE 'none' END
  )
  RETURNING * INTO v_appointment;

  INSERT INTO appointment_status_history (appointment_id, status)
  VALUES (v_appointment.id, v_status);

  RETURN v_appointment;
END;
$$;

GRANT EXECUTE ON FUNCTION create_appointment_safely(UUID, UUID, UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, TEXT) TO authenticated, service_role;

-- ── API keys (Business plan) ───────────────────────────────
CREATE TABLE IF NOT EXISTS api_keys (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  key_prefix    TEXT NOT NULL,
  key_hash      TEXT NOT NULL UNIQUE,
  last_used_at  TIMESTAMPTZ,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_business ON api_keys(business_id);

ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "api_keys_owner_read" ON api_keys;
CREATE POLICY "api_keys_owner_read"
  ON api_keys FOR SELECT
  USING (is_business_member(business_id, 'owner'));

DROP POLICY IF EXISTS "api_keys_owner_insert" ON api_keys;
CREATE POLICY "api_keys_owner_insert"
  ON api_keys FOR INSERT
  WITH CHECK (is_business_member(business_id, 'owner') AND business_effective_plan(business_id) = 'business');

DROP POLICY IF EXISTS "api_keys_owner_revoke" ON api_keys;
CREATE POLICY "api_keys_owner_revoke"
  ON api_keys FOR UPDATE
  USING (is_business_member(business_id, 'owner'));
