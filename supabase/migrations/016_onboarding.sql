-- ============================================================
-- ONBOARDING CHECKLIST
-- Flags for the steps that can't be detected from the data
-- (hours reviewed, link shared, checklist dismissed).
-- e.g. {"hours": "2026-10-05T…", "shared": "…", "dismissed": "…"}
-- ============================================================

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS onboarding JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Businesses that already take bookings don't need the checklist.
UPDATE businesses b
SET onboarding = onboarding || jsonb_build_object('dismissed', NOW())
WHERE NOT (onboarding ? 'dismissed')
  AND EXISTS (SELECT 1 FROM appointments a WHERE a.business_id = b.id);
