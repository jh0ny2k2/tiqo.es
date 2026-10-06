-- ============================================================
-- STATS: occupancy per weekday/hour and returning customers.
-- Owners only (or the server). Requires 012 (employee schedules).
-- ============================================================

-- Minutes covered by a multirange.
CREATE OR REPLACE FUNCTION mr_minutes(m tstzmultirange)
RETURNS NUMERIC
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(SUM(EXTRACT(EPOCH FROM upper(r) - lower(r))), 0) / 60 FROM unnest(m) AS r
$$;

/**
 * For each weekday (0 = Sunday) and hour: minutes the team could work
 * (schedule − breaks − absences) and minutes booked inside that time.
 * Occupancy = booked / available.
 */
CREATE OR REPLACE FUNCTION business_occupancy(bid UUID, p_from DATE, p_to DATE)
RETURNS TABLE (dow SMALLINT, hour SMALLINT, available_minutes INTEGER, booked_minutes INTEGER)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz TEXT;
BEGIN
  IF NOT is_business_member(bid, 'owner') AND COALESCE(auth.jwt() ->> 'role', '') <> 'service_role' THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_to < p_from OR p_to - p_from > 370 THEN
    RAISE EXCEPTION 'INVALID: Rango de fechas no válido.';
  END IF;
  SELECT COALESCE(timezone, 'Europe/Madrid') INTO v_tz FROM businesses WHERE id = bid;

  RETURN QUERY
  WITH days AS (
    SELECT d::date AS day FROM generate_series(p_from, p_to, INTERVAL '1 day') AS d
  ),
  sched AS (
    SELECT e.id AS emp, dd.day,
      CASE WHEN eh.employee_id IS NOT NULL THEN eh.is_day_off ELSE COALESCE(bh.is_closed, true) END AS off,
      CASE WHEN eh.employee_id IS NOT NULL THEN eh.start_time ELSE bh.open_time END AS st,
      CASE WHEN eh.employee_id IS NOT NULL THEN eh.end_time ELSE bh.close_time END AS et,
      eh.break_start AS bs, eh.break_end AS be
    FROM employees e
    CROSS JOIN days dd
    LEFT JOIN employee_hours eh ON eh.employee_id = e.id AND eh.day_of_week = EXTRACT(DOW FROM dd.day)
    LEFT JOIN business_hours bh ON bh.business_id = bid AND bh.day_of_week = EXTRACT(DOW FROM dd.day)
    WHERE e.business_id = bid AND e.is_active
  ),
  work AS (
    SELECT s.emp, s.day,
      tstzmultirange(tstzrange((s.day + s.st) AT TIME ZONE v_tz, (s.day + s.et) AT TIME ZONE v_tz, '[)'))
      - COALESCE(
          CASE WHEN s.bs IS NOT NULL THEN tstzmultirange(tstzrange((s.day + s.bs) AT TIME ZONE v_tz, (s.day + s.be) AT TIME ZONE v_tz, '[)')) END,
          '{}'::tstzmultirange)
      - COALESCE((
          SELECT range_agg(tstzrange(b.start_time, b.end_time, '[)'))
          FROM blocked_times b
          WHERE b.business_id = bid
            AND (b.employee_id = s.emp OR b.employee_id IS NULL)
            AND b.end_time > (s.day::timestamp AT TIME ZONE v_tz)
            AND b.start_time < ((s.day + 1)::timestamp AT TIME ZONE v_tz)
        ), '{}'::tstzmultirange) AS mr
    FROM sched s
    WHERE NOT s.off AND s.st IS NOT NULL AND s.et > s.st
  ),
  booked AS (
    SELECT a.employee_id AS emp, range_agg(tstzrange(a.start_time, a.end_time, '[)')) AS mr
    FROM appointments a
    WHERE a.business_id = bid
      AND a.status <> 'cancelled'
      AND a.start_time < ((p_to + 1)::timestamp AT TIME ZONE v_tz)
      AND a.end_time > (p_from::timestamp AT TIME ZONE v_tz)
    GROUP BY a.employee_id
  ),
  slots AS (
    SELECT w.emp, w.day, h,
      w.mr * tstzmultirange(tstzrange(
        (w.day + make_interval(hours => h)) AT TIME ZONE v_tz,
        (w.day + make_interval(hours => h + 1)) AT TIME ZONE v_tz, '[)')) AS avail
    FROM work w
    CROSS JOIN generate_series(0, 23) AS h
  )
  SELECT EXTRACT(DOW FROM s.day)::smallint,
         s.h::smallint,
         ROUND(SUM(mr_minutes(s.avail)))::int,
         ROUND(SUM(mr_minutes(s.avail * COALESCE(b.mr, '{}'::tstzmultirange))))::int
  FROM slots s
  LEFT JOIN booked b ON b.emp = s.emp
  GROUP BY 1, 2
  HAVING SUM(mr_minutes(s.avail)) > 0
  ORDER BY 1, 2;
END;
$$;

GRANT EXECUTE ON FUNCTION business_occupancy(UUID, DATE, DATE) TO authenticated, service_role;

/**
 * Per month: customers who came for the first time vs customers who had
 * already come before (only appointments that happened: confirmed/completed).
 */
CREATE OR REPLACE FUNCTION business_customer_months(bid UUID, p_months INTEGER DEFAULT 6)
RETURNS TABLE (month DATE, new_customers INTEGER, returning_customers INTEGER)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz TEXT;
BEGIN
  IF NOT is_business_member(bid, 'owner') AND COALESCE(auth.jwt() ->> 'role', '') <> 'service_role' THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  SELECT COALESCE(timezone, 'Europe/Madrid') INTO v_tz FROM businesses WHERE id = bid;

  RETURN QUERY
  WITH visits AS (
    SELECT a.customer_id, (a.start_time AT TIME ZONE v_tz)::date AS d
    FROM appointments a
    WHERE a.business_id = bid AND a.status IN ('confirmed', 'completed') AND a.start_time <= NOW()
  ),
  firsts AS (
    SELECT v.customer_id, MIN(v.d) AS f FROM visits v GROUP BY v.customer_id
  ),
  months AS (
    SELECT generate_series(
      (date_trunc('month', NOW() AT TIME ZONE v_tz) - make_interval(months => GREATEST(p_months, 1) - 1))::date,
      date_trunc('month', NOW() AT TIME ZONE v_tz)::date,
      INTERVAL '1 month')::date AS m
  )
  SELECT mo.m,
    (SELECT COUNT(*) FROM firsts fi WHERE date_trunc('month', fi.f)::date = mo.m)::int,
    (SELECT COUNT(DISTINCT v.customer_id) FROM visits v JOIN firsts fi USING (customer_id)
      WHERE date_trunc('month', v.d)::date = mo.m AND fi.f < mo.m)::int
  FROM months mo
  ORDER BY mo.m;
END;
$$;

GRANT EXECUTE ON FUNCTION business_customer_months(UUID, INTEGER) TO authenticated, service_role;

/**
 * Of the customers whose first visit was 60+ days ago (and within the last
 * year), how many came back at least once. Null if there aren't any yet.
 */
CREATE OR REPLACE FUNCTION business_repeat_rate(bid UUID)
RETURNS TABLE (eligible INTEGER, returned INTEGER)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT is_business_member(bid, 'owner') AND COALESCE(auth.jwt() ->> 'role', '') <> 'service_role' THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  RETURN QUERY
  WITH visits AS (
    SELECT a.customer_id, a.start_time
    FROM appointments a
    WHERE a.business_id = bid AND a.status IN ('confirmed', 'completed') AND a.start_time <= NOW()
  ),
  per AS (
    SELECT v.customer_id, MIN(v.start_time) AS first_at, COUNT(*) AS n FROM visits v GROUP BY v.customer_id
  )
  SELECT COUNT(*)::int, COUNT(*) FILTER (WHERE p.n > 1)::int
  FROM per p
  WHERE p.first_at < NOW() - INTERVAL '60 days' AND p.first_at > NOW() - INTERVAL '365 days';
END;
$$;

GRANT EXECUTE ON FUNCTION business_repeat_rate(UUID) TO authenticated, service_role;
