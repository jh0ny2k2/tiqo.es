-- ============================================================
-- NEW BOOKING ALERTS
-- The business (and the booked professional) get an email when a
-- customer books online. Both on by default; owners can switch them off.
-- ============================================================

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS notify_new_booking          BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_employee_new_booking BOOLEAN NOT NULL DEFAULT true;
