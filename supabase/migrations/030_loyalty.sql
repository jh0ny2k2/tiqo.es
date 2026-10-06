-- ============================================================
-- LOYALTY ("el décimo corte gratis")
-- Visits = appointments that happened (confirmed/completed, already
-- started). Every `loyalty_visits` visits since the last redemption the
-- customer earns the reward; staff redeem it, which starts a new card.
-- ============================================================

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS loyalty_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS loyalty_visits  SMALLINT NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS loyalty_reward  TEXT NOT NULL DEFAULT 'Un corte gratis';

ALTER TABLE businesses DROP CONSTRAINT IF EXISTS businesses_loyalty_visits_check;
ALTER TABLE businesses ADD CONSTRAINT businesses_loyalty_visits_check CHECK (loyalty_visits BETWEEN 3 AND 50);
ALTER TABLE businesses DROP CONSTRAINT IF EXISTS businesses_loyalty_reward_check;
ALTER TABLE businesses ADD CONSTRAINT businesses_loyalty_reward_check CHECK (char_length(loyalty_reward) BETWEEN 2 AND 80);

CREATE TABLE IF NOT EXISTS loyalty_redemptions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  appointment_id  UUID REFERENCES appointments(id) ON DELETE SET NULL,
  redeemed_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  redeemed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_redemptions_customer ON loyalty_redemptions(customer_id, redeemed_at DESC);

ALTER TABLE loyalty_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "loyalty_redemptions_member_read" ON loyalty_redemptions;
CREATE POLICY "loyalty_redemptions_member_read" ON loyalty_redemptions FOR SELECT
  USING (is_business_member(business_id, 'employee'));
-- Inserts go through redeem_loyalty_reward() (checks the reward is really earned).

/** A customer's card: visits on the current card and whether a reward is waiting. */
CREATE OR REPLACE FUNCTION customer_loyalty(p_customer_id UUID)
RETURNS TABLE (enabled BOOLEAN, visits INTEGER, needed INTEGER, reward TEXT, rewards_available INTEGER)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cust  customers;
  v_biz   businesses;
  v_since TIMESTAMPTZ;
  v_count INTEGER;
BEGIN
  SELECT * INTO v_cust FROM customers WHERE id = p_customer_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  -- The customer themselves or staff of that business.
  IF NOT (v_cust.user_id = auth.uid() OR is_business_member(v_cust.business_id, 'employee')
          OR COALESCE(auth.jwt() ->> 'role', '') = 'service_role') THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT * INTO v_biz FROM businesses WHERE id = v_cust.business_id;
  SELECT MAX(redeemed_at) INTO v_since FROM loyalty_redemptions WHERE customer_id = p_customer_id;

  SELECT COUNT(*) INTO v_count
  FROM appointments
  WHERE customer_id = p_customer_id
    AND status IN ('confirmed', 'completed')
    AND start_time <= NOW()
    AND (v_since IS NULL OR start_time > v_since);

  enabled := v_biz.loyalty_enabled;
  needed := v_biz.loyalty_visits;
  reward := v_biz.loyalty_reward;
  rewards_available := v_count / v_biz.loyalty_visits;
  visits := v_count % v_biz.loyalty_visits;
  RETURN NEXT;
END;
$$;

REVOKE EXECUTE ON FUNCTION customer_loyalty(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION customer_loyalty(UUID) TO authenticated, service_role;

/** Staff: the customer used their reward. Only if one is really available. */
CREATE OR REPLACE FUNCTION redeem_loyalty_reward(p_customer_id UUID, p_appointment_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_business UUID;
  v_card     RECORD;
BEGIN
  SELECT business_id INTO v_business FROM customers WHERE id = p_customer_id;
  IF v_business IS NULL OR NOT is_business_member(v_business, 'employee') THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  SELECT * INTO v_card FROM customer_loyalty(p_customer_id);
  IF NOT v_card.enabled OR v_card.rewards_available < 1 THEN
    RAISE EXCEPTION 'NO_REWARD: Este cliente todavía no tiene el premio.';
  END IF;
  INSERT INTO loyalty_redemptions (business_id, customer_id, appointment_id, redeemed_by)
  VALUES (v_business, p_customer_id, p_appointment_id, auth.uid());
END;
$$;

REVOKE EXECUTE ON FUNCTION redeem_loyalty_reward(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION redeem_loyalty_reward(UUID, UUID) TO authenticated;

/** Logged-in customer: their cards in every business with the program on. */
CREATE OR REPLACE FUNCTION my_loyalty_cards()
RETURNS TABLE (business_id UUID, business_name TEXT, business_slug TEXT, visits INTEGER, needed INTEGER, reward TEXT, rewards_available INTEGER)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c RECORD;
  l RECORD;
BEGIN
  FOR c IN
    SELECT cu.id, b.id AS bid, b.name, b.slug
    FROM customers cu JOIN businesses b ON b.id = cu.business_id
    WHERE cu.user_id = auth.uid() AND b.loyalty_enabled
  LOOP
    SELECT * INTO l FROM customer_loyalty(c.id);
    business_id := c.bid; business_name := c.name; business_slug := c.slug;
    visits := l.visits; needed := l.needed; reward := l.reward; rewards_available := l.rewards_available;
    RETURN NEXT;
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION my_loyalty_cards() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION my_loyalty_cards() TO authenticated;
