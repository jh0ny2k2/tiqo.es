-- ============================================================
-- 1) get_available_slots: business hours are wall-clock times in the
--    business timezone. The previous version treated them as UTC, so a
--    shop opening at 09:00 in Madrid offered its first slot at 11:00.
-- ============================================================
CREATE OR REPLACE FUNCTION get_available_slots(
  p_employee_id   UUID,
  p_service_id    UUID,
  p_date          DATE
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
  v_duration      INTEGER;
  v_is_day_off    BOOLEAN;
  v_slot          TIMESTAMPTZ;
  v_slot_end      TIMESTAMPTZ;
  v_day_end       TIMESTAMPTZ;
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

  SELECT start_time, end_time, is_day_off INTO v_start_time, v_end_time, v_is_day_off
  FROM employee_hours
  WHERE employee_id = p_employee_id AND day_of_week = v_day_of_week;

  IF NOT FOUND OR v_is_day_off THEN
    IF v_is_day_off THEN
      RETURN;
    END IF;
    SELECT open_time, close_time, is_closed INTO v_start_time, v_end_time, v_is_day_off
    FROM business_hours
    WHERE business_id = v_business_id AND day_of_week = v_day_of_week;
    IF NOT FOUND OR v_is_day_off THEN
      RETURN;
    END IF;
  END IF;

  -- (date + time) is a local wall-clock timestamp; AT TIME ZONE turns it
  -- into the real instant for that zone (handles summer/winter time).
  v_slot    := (p_date + v_start_time) AT TIME ZONE v_tz;
  v_day_end := (p_date + v_end_time) AT TIME ZONE v_tz;

  WHILE v_slot + make_interval(mins => v_duration) <= v_day_end LOOP
    v_slot_end := v_slot + make_interval(mins => v_duration);

    IF NOT EXISTS (
      SELECT 1 FROM appointments
      WHERE employee_id = p_employee_id
        AND status NOT IN ('cancelled')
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

GRANT EXECUTE ON FUNCTION get_available_slots(UUID, UUID, DATE) TO anon, authenticated;

-- ============================================================
-- 2) Customer self-cancellation, enforcing the business's
--    cancellation policy (hours of notice).
-- ============================================================
CREATE OR REPLACE FUNCTION cancel_appointment_by_customer(p_appointment_id UUID)
RETURNS appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_apt   appointments;
  v_hours INTEGER;
BEGIN
  SELECT a.* INTO v_apt
  FROM appointments a
  JOIN customers c ON c.id = a.customer_id
  WHERE a.id = p_appointment_id
    AND c.user_id = auth.uid()
  FOR UPDATE OF a;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Cita no encontrada.';
  END IF;

  IF v_apt.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Esta cita ya no se puede cancelar.';
  END IF;

  SELECT cancellation_policy_hours INTO v_hours
  FROM businesses WHERE id = v_apt.business_id;

  -- Unpaid deposit bookings can always be released.
  IF v_apt.deposit_status <> 'pending'
     AND v_apt.start_time - make_interval(hours => COALESCE(v_hours, 0)) < NOW()
  THEN
    RAISE EXCEPTION 'TOO_LATE: Solo se puede cancelar online con % h de antelación.', v_hours;
  END IF;

  UPDATE appointments
  SET status = 'cancelled'
  WHERE id = v_apt.id
  RETURNING * INTO v_apt;

  RETURN v_apt;
END;
$$;

REVOKE ALL ON FUNCTION cancel_appointment_by_customer(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cancel_appointment_by_customer(UUID) TO authenticated;
