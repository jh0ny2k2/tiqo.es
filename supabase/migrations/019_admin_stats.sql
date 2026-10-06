-- ============================================================
-- ADMIN PANEL (/admin, Tiqo staff only)
-- Per-business booking totals computed in the database so the panel
-- stays fast as the number of businesses grows. Server only.
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_appointments_business_created ON appointments(business_id, created_at);

CREATE OR REPLACE FUNCTION admin_business_stats()
RETURNS TABLE (
  business_id      UUID,
  bookings_total   INTEGER,
  bookings_30d     INTEGER,
  last_booking_at  TIMESTAMPTZ,
  customers_total  INTEGER,
  employees_active INTEGER,
  services_active  INTEGER
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    b.id,
    COALESCE(a.total, 0)::int,
    COALESCE(a.last30, 0)::int,
    a.last_at,
    (SELECT COUNT(*) FROM customers c WHERE c.business_id = b.id)::int,
    (SELECT COUNT(*) FROM employees e WHERE e.business_id = b.id AND e.is_active)::int,
    (SELECT COUNT(*) FROM services s WHERE s.business_id = b.id AND s.is_active)::int
  FROM businesses b
  LEFT JOIN (
    SELECT business_id,
           COUNT(*) FILTER (WHERE status <> 'cancelled') AS total,
           COUNT(*) FILTER (WHERE status <> 'cancelled' AND created_at > NOW() - INTERVAL '30 days') AS last30,
           MAX(created_at) AS last_at
    FROM appointments
    GROUP BY business_id
  ) a ON a.business_id = b.id
$$;

REVOKE EXECUTE ON FUNCTION admin_business_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION admin_business_stats() TO service_role;
