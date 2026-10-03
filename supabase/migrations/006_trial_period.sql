-- Free plan = 30-day trial. current_period_end marks when the trial ends.

CREATE OR REPLACE FUNCTION create_business(
  p_name        TEXT,
  p_slug        TEXT,
  p_phone       TEXT DEFAULT NULL,
  p_address     TEXT DEFAULT NULL,
  p_city        TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_category    TEXT DEFAULT 'barbershop'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_biz_id  UUID;
  v_slug    TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_slug := p_slug;
  IF EXISTS (SELECT 1 FROM businesses WHERE slug = v_slug) THEN
    v_slug := v_slug || '-' || EXTRACT(EPOCH FROM NOW())::BIGINT;
  END IF;

  INSERT INTO businesses (owner_id, name, slug, phone, address, city, description, category)
  VALUES (v_user_id, p_name, v_slug, p_phone, p_address, p_city, p_description, p_category)
  RETURNING id INTO v_biz_id;

  INSERT INTO business_members (business_id, user_id, role)
  VALUES (v_biz_id, v_user_id, 'owner');

  INSERT INTO business_hours (business_id, day_of_week, open_time, close_time, is_closed)
  VALUES
    (v_biz_id, 0, '09:00', '19:00', true),
    (v_biz_id, 1, '09:00', '19:00', false),
    (v_biz_id, 2, '09:00', '19:00', false),
    (v_biz_id, 3, '09:00', '19:00', false),
    (v_biz_id, 4, '09:00', '19:00', false),
    (v_biz_id, 5, '09:00', '19:00', false),
    (v_biz_id, 6, '09:00', '14:00', false);

  INSERT INTO subscriptions (business_id, plan, status, current_period_start, current_period_end)
  VALUES (v_biz_id, 'free', 'active', NOW(), NOW() + INTERVAL '30 days');

  RETURN json_build_object('id', v_biz_id, 'slug', v_slug);
END;
$$;

REVOKE ALL ON FUNCTION create_business(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_business(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- Existing free businesses get 30 days counted from today
UPDATE subscriptions
SET current_period_start = NOW(),
    current_period_end   = NOW() + INTERVAL '30 days'
WHERE plan = 'free' AND current_period_end IS NULL;
