-- ============================================================
-- PER-PROFESSIONAL SERVICE DURATION
-- employee_services.duration_minutes overrides the service duration for
-- that professional (e.g. a cut takes Juan 45 min instead of 30).
-- Used by slots, customer bookings and reschedules. Requires 015 and 025.
-- ============================================================

ALTER TABLE employee_services
  ADD COLUMN IF NOT EXISTS duration_minutes SMALLINT
  CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 5 AND 480);

-- How long this service takes with this professional.
CREATE OR REPLACE FUNCTION service_duration_for(p_employee_id UUID, p_service_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT es.duration_minutes FROM employee_services es WHERE es.employee_id = p_employee_id AND es.service_id = p_service_id),
    (SELECT s.duration_minutes FROM services s WHERE s.id = p_service_id)
  )
$$;

GRANT EXECUTE ON FUNCTION service_duration_for(UUID, UUID) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION _available_slots(
  p_employee_id UUID,
  p_service_id  UUID,
  p_date        DATE,
  p_ignore      UUID
)
RETURNS TABLE (slot_time TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_day_of_week   SMALLINT;
  v_start_time    TIME;
  v_end_time      TIME;
  v_break_start   TIME;
  v_break_end     TIME;
  v_duration      INTEGER;
  v_is_day_off    BOOLEAN;
  v_slot          TIMESTAMPTZ;
  v_slot_end      TIMESTAMPTZ;
  v_day_end       TIMESTAMPTZ;
  v_brk_from      TIMESTAMPTZ;
  v_brk_to        TIMESTAMPTZ;
  v_business_id   UUID;
  v_tz            TEXT;
BEGIN
  v_day_of_week := EXTRACT(DOW FROM p_date);

  SELECT s.duration_minutes, s.business_id, COALESCE(b.timezone, 'Europe/Madrid')
    INTO v_duration, v_business_id, v_tz
  FROM services s
  JOIN businesses b ON b.id = s.business_id
  WHERE s.id = p_service_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  -- This professional may take longer/shorter than the service default.
  v_duration := service_duration_for(p_employee_id, p_service_id);

  SELECT start_time, end_time, is_day_off, break_start, break_end
    INTO v_start_time, v_end_time, v_is_day_off, v_break_start, v_break_end
  FROM employee_hours
  WHERE employee_id = p_employee_id AND day_of_week = v_day_of_week;

  IF FOUND THEN
    IF v_is_day_off THEN
      RETURN;
    END IF;
  ELSE
    SELECT open_time, close_time, is_closed INTO v_start_time, v_end_time, v_is_day_off
    FROM business_hours
    WHERE business_id = v_business_id AND day_of_week = v_day_of_week;
    IF NOT FOUND OR v_is_day_off THEN
      RETURN;
    END IF;
    v_break_start := NULL;
    v_break_end := NULL;
  END IF;

  v_slot    := (p_date + v_start_time) AT TIME ZONE v_tz;
  v_day_end := (p_date + v_end_time) AT TIME ZONE v_tz;
  IF v_break_start IS NOT NULL THEN
    v_brk_from := (p_date + v_break_start) AT TIME ZONE v_tz;
    v_brk_to   := (p_date + v_break_end) AT TIME ZONE v_tz;
  END IF;

  WHILE v_slot + make_interval(mins => v_duration) <= v_day_end LOOP
    v_slot_end := v_slot + make_interval(mins => v_duration);

    IF (v_brk_from IS NULL OR NOT tstzrange(v_brk_from, v_brk_to, '[)') && tstzrange(v_slot, v_slot_end, '[)'))
    AND NOT EXISTS (
      SELECT 1 FROM appointments
      WHERE employee_id = p_employee_id
        AND status NOT IN ('cancelled')
        AND id IS DISTINCT FROM p_ignore
        AND tstzrange(start_time, end_time, '[)') && tstzrange(v_slot, v_slot_end, '[)')
    )
    AND NOT EXISTS (
      SELECT 1 FROM blocked_times
      WHERE (employee_id = p_employee_id OR employee_id IS NULL)
        AND business_id = v_business_id
        AND tstzrange(start_time, end_time, '[)') && tstzrange(v_slot, v_slot_end, '[)')
    )
    AND v_slot > NOW()
    THEN
      slot_time := v_slot;
      RETURN NEXT;
    END IF;

    v_slot := v_slot + INTERVAL '30 minutes';
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION reschedule_appointment_by_customer(p_appointment_id UUID, p_new_start TIMESTAMPTZ)
RETURNS appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apt      appointments;
  v_duration INTEGER;
  v_tz       TEXT;
  v_new_end  TIMESTAMPTZ;
  v_count    INTEGER;
BEGIN
  SELECT a.* INTO v_apt
  FROM appointments a
  JOIN customers c ON c.id = a.customer_id
  WHERE a.id = p_appointment_id AND c.user_id = auth.uid()
  FOR UPDATE OF a;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Cita no encontrada.';
  END IF;

  PERFORM _check_customer_can_reschedule(v_apt);

  SELECT s.duration_minutes, COALESCE(b.timezone, 'Europe/Madrid') INTO v_duration, v_tz
  FROM services s JOIN businesses b ON b.id = s.business_id
  WHERE s.id = v_apt.service_id;
  v_duration := service_duration_for(v_apt.employee_id, v_apt.service_id);

  IF p_new_start = v_apt.start_time OR NOT EXISTS (
    SELECT 1 FROM _available_slots(v_apt.employee_id, v_apt.service_id, (p_new_start AT TIME ZONE v_tz)::date, v_apt.id) s
    WHERE s.slot_time = p_new_start
  ) THEN
    RAISE EXCEPTION 'SLOT_TAKEN: Este horario ya no está disponible.';
  END IF;

  v_new_end := p_new_start + make_interval(mins => v_duration);

  -- Serialize against concurrent bookings of the same professional.
  PERFORM id FROM appointments
  WHERE employee_id = v_apt.employee_id
    AND id <> v_apt.id
    AND status NOT IN ('cancelled')
    AND tstzrange(start_time, end_time, '[)') && tstzrange(p_new_start, v_new_end, '[)')
  FOR UPDATE;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'SLOT_TAKEN: Este horario ya no está disponible.';
  END IF;

  UPDATE appointments
  SET start_time = p_new_start,
      end_time = v_new_end,
      reschedule_count = reschedule_count + 1,
      reminder_email_sent_at = NULL,
      reminder_phone_sent_at = NULL,
      review_request_sent_at = NULL
  WHERE id = v_apt.id
  RETURNING * INTO v_apt;

  RETURN v_apt;
END;
$$;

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
  v_duration := service_duration_for(p_employee_id, p_service_id);

  v_plan := business_effective_plan(p_business_id);
  IF v_plan = 'expired' THEN
    RAISE EXCEPTION 'BUSINESS_INACTIVE: Este negocio no acepta reservas online ahora mismo.';
  END IF;

  SELECT * INTO v_biz FROM businesses WHERE id = p_business_id;

  -- Customers must pick an offered slot (schedule, break, absences, past).
  -- Staff and the API may book freely (walk-ins, favours, imports).
  IF NOT (v_is_member OR v_is_service) THEN
    IF p_end_time <> p_start_time + make_interval(mins => v_duration)
       OR NOT EXISTS (
         SELECT 1 FROM get_available_slots(
           p_employee_id, p_service_id,
           (p_start_time AT TIME ZONE COALESCE(v_biz.timezone, 'Europe/Madrid'))::date
         ) s
         WHERE s.slot_time = p_start_time
       )
    THEN
      RAISE EXCEPTION 'SLOT_TAKEN: Este horario ya no está disponible.';
    END IF;
    p_price := v_price;
  END IF;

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
