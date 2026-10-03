-- ============================================================
-- EMPLOYEE ACCESS: invite employees to the dashboard. An employee
-- only sees and manages their OWN appointments; owners see everything.
-- Requires 007 and 008.
-- ============================================================

-- ── Invitations ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employee_invitations (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id  UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  employee_id  UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  email        TEXT NOT NULL,
  token_hash   TEXT NOT NULL UNIQUE,
  invited_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at   TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days',
  accepted_at  TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employee_invitations_employee ON employee_invitations(employee_id);

ALTER TABLE employee_invitations ENABLE ROW LEVEL SECURITY;

-- Owners can list invitations; creating/accepting happens server-side.
DROP POLICY IF EXISTS "employee_invitations_owner_read" ON employee_invitations;
CREATE POLICY "employee_invitations_owner_read"
  ON employee_invitations FOR SELECT
  USING (is_business_member(business_id, 'owner'));

-- One login per employee profile, one profile per login and business.
CREATE UNIQUE INDEX IF NOT EXISTS idx_employees_user_business
  ON employees(business_id, user_id) WHERE user_id IS NOT NULL;

-- ── Helper: is this employee profile the caller? ───────────
CREATE OR REPLACE FUNCTION is_own_employee(eid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM employees e
    JOIN business_members m ON m.business_id = e.business_id AND m.user_id = e.user_id
    WHERE e.id = eid
      AND e.user_id = auth.uid()
      AND m.role IN ('owner', 'employee')
  );
$$;

GRANT EXECUTE ON FUNCTION is_own_employee(UUID) TO authenticated;

-- ── Appointments: owners see all, employees only their own ──
DROP POLICY IF EXISTS "appointments_customer_read" ON appointments;
CREATE POLICY "appointments_customer_read"
  ON appointments FOR SELECT
  USING (
    is_business_member(business_id, 'owner')
    OR is_own_employee(employee_id)
    OR EXISTS (
      SELECT 1 FROM customers c
      WHERE c.id = appointments.customer_id AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "appointments_customer_insert" ON appointments;
CREATE POLICY "appointments_customer_insert"
  ON appointments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM customers c
      WHERE c.id = appointments.customer_id AND c.user_id = auth.uid()
    )
    OR is_business_member(business_id, 'owner')
    OR is_own_employee(employee_id)
  );

DROP POLICY IF EXISTS "appointments_member_update" ON appointments;
CREATE POLICY "appointments_member_update"
  ON appointments FOR UPDATE
  USING (is_business_member(business_id, 'owner') OR is_own_employee(employee_id))
  -- An employee can't hand an appointment over to a colleague.
  WITH CHECK (is_business_member(business_id, 'owner') OR is_own_employee(employee_id));

DROP POLICY IF EXISTS "aph_member_read" ON appointment_status_history;
CREATE POLICY "aph_member_read"
  ON appointment_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM appointments a
      WHERE a.id = appointment_status_history.appointment_id
        AND (is_business_member(a.business_id, 'owner') OR is_own_employee(a.employee_id))
    )
  );

-- ── create_appointment_safely: employees book only for themselves ──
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
  v_is_owner     BOOLEAN;
  v_is_member    BOOLEAN;
  v_plan         TEXT;
  v_price        INTEGER;
  v_duration     INTEGER;
  v_deposit      INTEGER := 0;
  v_status       TEXT := 'confirmed';
  v_biz          businesses;
BEGIN
  v_is_owner  := is_business_member(p_business_id, 'owner');
  v_is_member := is_business_member(p_business_id, 'employee');

  IF v_is_member AND NOT v_is_owner AND NOT is_own_employee(p_employee_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Solo puedes crear citas en tu propia agenda.';
  END IF;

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

  IF NOT (v_is_member OR v_is_service) THEN
    p_price := v_price;
  END IF;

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
