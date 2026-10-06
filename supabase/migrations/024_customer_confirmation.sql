-- ============================================================
-- CUSTOMER CONFIRMATION FROM THE REMINDER
-- The customer answered "Confirmo" to the WhatsApp/SMS reminder.
-- ============================================================

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS customer_confirmed_at TIMESTAMPTZ;
