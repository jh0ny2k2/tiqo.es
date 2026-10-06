-- ============================================================
-- QUICK BLOCKS FROM THE CALENDAR
-- Staff can block/unblock time in their OWN agenda (lunch, an errand…).
-- Whole-business closures and other people's agendas stay owner-only.
-- ============================================================

DROP POLICY IF EXISTS "blocked_times_staff_own" ON blocked_times;
CREATE POLICY "blocked_times_staff_own"
  ON blocked_times FOR ALL
  USING (employee_id IS NOT NULL AND is_own_employee(employee_id) AND is_business_member(business_id, 'employee'))
  WITH CHECK (employee_id IS NOT NULL AND is_own_employee(employee_id) AND is_business_member(business_id, 'employee'));
