-- ============================================================
-- REFERRALS: "Invita a otra barbería y tenéis los dos un mes gratis"
-- - Each owner has a code (tiqo.es/r/<code>).
-- - The invited business gets +30 days of trial right away.
-- - The inviter gets 1 free month once the invited business PAYS
--   (granted by the server from the Stripe webhook).
-- ============================================================

CREATE TABLE IF NOT EXISTS referral_codes (
  owner_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code        TEXT NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9]{6,12}$'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS referrals (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_owner_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_business_id  UUID NOT NULL UNIQUE REFERENCES businesses(id) ON DELETE CASCADE,
  status                TEXT NOT NULL DEFAULT 'signed_up' CHECK (status IN ('signed_up', 'rewarded')),
  reward                TEXT,          -- 'stripe_credit' | 'trial_extension'
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  rewarded_at           TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_owner_id);

ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "referral_codes_own_read" ON referral_codes;
CREATE POLICY "referral_codes_own_read" ON referral_codes FOR SELECT USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "referrals_referrer_read" ON referrals;
CREATE POLICY "referrals_referrer_read" ON referrals FOR SELECT USING (referrer_owner_id = auth.uid());

-- My code (created on first use). Only owners of a business get one.
CREATE OR REPLACE FUNCTION get_my_referral_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM businesses WHERE owner_id = auth.uid()) THEN
    RETURN NULL;
  END IF;
  SELECT code INTO v_code FROM referral_codes WHERE owner_id = auth.uid();
  IF v_code IS NOT NULL THEN
    RETURN v_code;
  END IF;
  LOOP
    v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 7);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM referral_codes WHERE code = v_code);
  END LOOP;
  INSERT INTO referral_codes (owner_id, code) VALUES (auth.uid(), v_code);
  RETURN v_code;
END;
$$;

GRANT EXECUTE ON FUNCTION get_my_referral_code() TO authenticated;

-- Public: who invites (for "Te invita Barbería X" on the sign-up page).
CREATE OR REPLACE FUNCTION referral_inviter_name(p_code TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.name
  FROM referral_codes rc
  JOIN businesses b ON b.owner_id = rc.owner_id
  WHERE rc.code = lower(p_code)
  ORDER BY b.created_at
  LIMIT 1
$$;

GRANT EXECUTE ON FUNCTION referral_inviter_name(TEXT) TO anon, authenticated;

/**
 * Called right after onboarding by the NEW owner. Links their first business
 * to the inviter and adds 30 days to the trial. Silently does nothing if the
 * code is wrong, it's their own code, or the account isn't brand new.
 */
CREATE OR REPLACE FUNCTION claim_referral(p_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer UUID;
  v_business UUID;
  v_count    INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  SELECT owner_id INTO v_referrer FROM referral_codes WHERE code = lower(p_code);
  IF v_referrer IS NULL OR v_referrer = auth.uid() THEN
    RETURN false;
  END IF;

  -- Only a brand-new owner with exactly one business (created in the last day).
  SELECT COUNT(*), MIN(id::text)::uuid INTO v_count, v_business FROM businesses WHERE owner_id = auth.uid();
  IF v_count <> 1 OR NOT EXISTS (
    SELECT 1 FROM businesses WHERE id = v_business AND created_at > NOW() - INTERVAL '1 day'
  ) OR EXISTS (SELECT 1 FROM referrals WHERE referred_business_id = v_business) THEN
    RETURN false;
  END IF;

  INSERT INTO referrals (referrer_owner_id, referred_business_id) VALUES (v_referrer, v_business);

  UPDATE subscriptions
  SET current_period_end = current_period_end + INTERVAL '30 days'
  WHERE business_id = v_business AND plan = 'free';

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION claim_referral(TEXT) TO authenticated;
