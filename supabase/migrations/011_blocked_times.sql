-- ============================================================
-- ABSENCES (vacations, holidays, breaks) — blocked_times
-- 1) Reasons are private: only staff of the business can read them.
--    Public availability goes through get_available_slots (SECURITY DEFINER).
-- 2) Customers can't book inside a blocked range, even bypassing the UI.
-- Requires 009.
-- ============================================================

DROP POLICY IF EXISTS "blocked_times_public_read" ON blocked_times;
DROP POLICY IF EXISTS "blocked_times_member_read" ON blocked_times;
CREATE POLICY "blocked_times_member_read"
  ON blocked_times FOR SELECT
  USING (is_business_member(business_id, 'employee'));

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

  -- Customers can't book during an absence. Staff may (e.g. a favour on a day off).
  IF NOT (v_is_member OR v_is_service) AND EXISTS (
    SELECT 1 FROM blocked_times
    WHERE business_id = p_business_id
      AND (employee_id = p_employee_id OR employee_id IS NULL)
      AND tstzrange(start_time, end_time, '[)') && tstzrange(p_start_time, p_end_time, '[)')
  ) THEN
    RAISE EXCEPTION 'SLOT_TAKEN: Este horario ya no está disponible.';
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
