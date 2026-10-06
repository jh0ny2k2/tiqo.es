-- ============================================================
-- SECURITY HARDENING (from `supabase db advisors`)
-- 1) Fixed search_path on functions that lacked it.
-- 2) Functions that only make sense for signed-in users are no longer
--    callable by anonymous visitors (they already checked auth inside;
--    this is defence in depth). Public ones keep anon access:
--    get_available_slots, get_review_context, submit_review_by_token,
--    business_rating, referral_inviter_name, business_effective_plan,
--    is_business_member / is_own_employee (used by RLS policies).
-- ============================================================

ALTER FUNCTION is_business_member(UUID, TEXT) SET search_path = public;
ALTER FUNCTION mr_minutes(tstzmultirange) SET search_path = public;
ALTER FUNCTION review_author_name(TEXT) SET search_path = public;
ALTER FUNCTION update_updated_at() SET search_path = public;
ALTER FUNCTION record_appointment_status_change() SET search_path = public;
ALTER FUNCTION protect_business_stripe_columns() SET search_path = public;

DO $$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'business_customer_months(uuid, integer)',
    'business_occupancy(uuid, date, date)',
    'business_repeat_rate(uuid)',
    'cancel_appointment_by_customer(uuid)',
    'claim_referral(text)',
    'create_appointment_safely(uuid, uuid, uuid, uuid, timestamptz, timestamptz, integer, text)',
    'create_business(text, text, text, text, text, text, text)',
    'get_my_referral_code()',
    'get_reschedule_slots(uuid, date)',
    'reschedule_appointment_by_customer(uuid, timestamptz)',
    'submit_my_review(uuid, smallint, text)'
  ] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f);
  END LOOP;
END $$;
