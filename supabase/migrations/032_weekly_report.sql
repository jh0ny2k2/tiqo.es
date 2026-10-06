-- ============================================================
-- WEEKLY REPORT (email to the owner every Monday)
-- On by default; owners can switch it off in Configuración → Avisos.
-- ============================================================

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS weekly_report BOOLEAN NOT NULL DEFAULT true;
