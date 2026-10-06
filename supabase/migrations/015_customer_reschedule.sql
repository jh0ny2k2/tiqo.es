-- ============================================================
-- CUSTOMER RESCHEDULE
-- Customers can move their own appointment (same service and
-- professional) to another free slot, within the cancellation policy,
-- up to 2 times. Requires 012 and 014.
-- ============================================================

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS reschedule_count SMALLINT NOT NULL DEFAULT 0;

-- ── Slot engine, optionally ignoring one appointment (the one being moved) ──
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

REVOKE EXECUTE ON FUNCTION _available_slots(UUID, UUID, DATE, UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION get_available_slots(
  p_employee_id   UUID,
  p_service_id    UUID,
  p_date          DATE
)
RETURNS TABLE (slot_time TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT slot_time FROM _available_slots(p_employee_id, p_service_id, p_date, NULL)
$$;

GRANT EXECUTE ON FUNCTION get_available_slots(UUID, UUID, DATE) TO anon, authenticated;

-- Shared rules for "can this customer move this appointment?". Raises if not.
CREATE OR REPLACE FUNCTION _check_customer_can_reschedule(v_apt appointments)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hours INTEGER;
BEGIN
  IF v_apt.status NOT IN ('pending', 'confirmed') OR v_apt.deposit_status = 'pending' THEN
    RAISE EXCEPTION 'INVALID_STATUS: Esta cita ya no se puede cambiar.';
  END IF;
  IF v_apt.reschedule_count >= 2 THEN
    RAISE EXCEPTION 'LIMIT: Ya has cambiado esta cita 2 veces. Para otro cambio, llama al negocio.';
  END IF;
  SELECT cancellation_policy_hours INTO v_hours FROM businesses WHERE id = v_apt.business_id;
  IF v_apt.start_time - make_interval(hours => COALESCE(v_hours, 0)) < NOW() THEN
    RAISE EXCEPTION 'TOO_LATE: Solo se puede cambiar online con % h de antelación.', v_hours;
  END IF;
  IF business_effective_plan(v_apt.business_id) = 'expired' THEN
    RAISE EXCEPTION 'BUSINESS_INACTIVE: Este negocio no acepta cambios online ahora mismo.';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION _check_customer_can_reschedule(appointments) FROM PUBLIC, anon, authenticated;

-- Free slots for moving one of MY appointments (its current slot counts as free).
CREATE OR REPLACE FUNCTION get_reschedule_slots(p_appointment_id UUID, p_date DATE)
RETURNS TABLE (slot_time TIMESTAMPTZ)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apt appointments;
BEGIN
  SELECT a.* INTO v_apt
  FROM appointments a
  JOIN customers c ON c.id = a.customer_id
  WHERE a.id = p_appointment_id AND c.user_id = auth.uid();
  IF NOT FOUND THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT s.slot_time FROM _available_slots(v_apt.employee_id, v_apt.service_id, p_date, v_apt.id) s
  WHERE s.slot_time <> v_apt.start_time;
END;
$$;

GRANT EXECUTE ON FUNCTION get_reschedule_slots(UUID, DATE) TO authenticated;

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

REVOKE ALL ON FUNCTION reschedule_appointment_by_customer(UUID, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reschedule_appointment_by_customer(UUID, TIMESTAMPTZ) TO authenticated;
