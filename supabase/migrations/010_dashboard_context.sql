  -- ============================================================
  -- PERFORMANCE: everything the dashboard layout needs in ONE round trip
  -- (memberships, active business, effective plan, subscription, own
  -- employee profile). SECURITY INVOKER: RLS still applies to every read.
  -- ============================================================
  CREATE OR REPLACE FUNCTION dashboard_context(p_preferred UUID DEFAULT NULL)
  RETURNS JSON
  LANGUAGE plpgsql
  STABLE
  SECURITY INVOKER
  SET search_path = public
  AS $$
  DECLARE
    v_uid     UUID := auth.uid();
    v_members JSON;
    v_active  UUID;
  BEGIN
    IF v_uid IS NULL THEN
      RETURN NULL;
    END IF;

    SELECT json_agg(
            json_build_object(
              'business_id', m.business_id,
              'role', m.role,
              'business', json_build_object(
                'id', b.id, 'name', b.name, 'slug', b.slug, 'logo_url', b.logo_url, 'city', b.city
              )
            ) ORDER BY m.created_at
          )
      INTO v_members
    FROM business_members m
    JOIN businesses b ON b.id = m.business_id
    WHERE m.user_id = v_uid AND m.role IN ('owner', 'employee');

    IF v_members IS NULL THEN
      RETURN json_build_object('memberships', '[]'::json);
    END IF;

    SELECT m.business_id INTO v_active
    FROM business_members m
    WHERE m.user_id = v_uid AND m.role IN ('owner', 'employee') AND m.business_id = p_preferred;

    IF v_active IS NULL THEN
      SELECT m.business_id INTO v_active
      FROM business_members m
      WHERE m.user_id = v_uid AND m.role IN ('owner', 'employee')
      ORDER BY m.created_at
      LIMIT 1;
    END IF;

    RETURN json_build_object(
      'memberships', v_members,
      'active_business_id', v_active,
      'effective_plan', business_effective_plan(v_active),
      'subscription', (
        SELECT row_to_json(s) FROM (
          SELECT plan, status, current_period_end, stripe_customer_id, stripe_subscription_id
          FROM subscriptions WHERE business_id = v_active
        ) s
      ),
      'employee_id', (
        SELECT id FROM employees WHERE business_id = v_active AND user_id = v_uid LIMIT 1
      )
    );
  END;
  $$;

  GRANT EXECUTE ON FUNCTION dashboard_context(UUID) TO authenticated;
