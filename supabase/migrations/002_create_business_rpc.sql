-- RPC: create_business
-- Creates a business and all initial setup atomically, bypassing RLS
-- (SECURITY DEFINER runs as the postgres superuser)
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
  v_user_id   UUID;
  v_biz_id    UUID;
  v_slug      TEXT;
  v_result    JSON;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Ensure slug uniqueness by appending timestamp if needed
  v_slug := p_slug;
  IF EXISTS (SELECT 1 FROM businesses WHERE slug = v_slug) THEN
    v_slug := v_slug || '-' || EXTRACT(EPOCH FROM NOW())::BIGINT;
  END IF;

  -- Create the business
  INSERT INTO businesses (owner_id, name, slug, phone, address, city, description, category)
  VALUES (v_user_id, p_name, v_slug, p_phone, p_address, p_city, p_description, p_category)
  RETURNING id INTO v_biz_id;

  -- Add owner as business member
  INSERT INTO business_members (business_id, user_id, role)
  VALUES (v_biz_id, v_user_id, 'owner');

  -- Create default business hours (Mon-Sun, 09:00-19:00, closed on Sunday)
  INSERT INTO business_hours (business_id, day_of_week, open_time, close_time, is_closed)
  VALUES
    (v_biz_id, 0, '09:00', '19:00', true),   -- Sunday closed
    (v_biz_id, 1, '09:00', '19:00', false),   -- Monday
    (v_biz_id, 2, '09:00', '19:00', false),   -- Tuesday
    (v_biz_id, 3, '09:00', '19:00', false),   -- Wednesday
    (v_biz_id, 4, '09:00', '19:00', false),   -- Thursday
    (v_biz_id, 5, '09:00', '19:00', false),   -- Friday
    (v_biz_id, 6, '09:00', '14:00', false);   -- Saturday (half day)

  -- Create free subscription
  INSERT INTO subscriptions (business_id, plan, status)
  VALUES (v_biz_id, 'free', 'active');

  SELECT json_build_object('id', v_biz_id, 'slug', v_slug) INTO v_result;
  RETURN v_result;
END;
$$;

-- Grant execute to authenticated users only
REVOKE ALL ON FUNCTION create_business FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_business TO authenticated;
