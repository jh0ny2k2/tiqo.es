-- ============================================================
-- SLOTLY — Initial Schema
-- Multi-tenant SaaS for bookings (barbershops, salons, etc.)
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ============================================================
-- BUSINESSES
-- ============================================================
CREATE TABLE businesses (
  id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id                    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name                        TEXT NOT NULL,
  slug                        TEXT NOT NULL UNIQUE,
  description                 TEXT,
  phone                       TEXT,
  email                       TEXT,
  address                     TEXT,
  city                        TEXT,
  country                     TEXT NOT NULL DEFAULT 'ES',
  logo_url                    TEXT,
  cover_url                   TEXT,
  photos                      TEXT[] DEFAULT '{}',
  category                    TEXT NOT NULL DEFAULT 'barbershop',
  timezone                    TEXT NOT NULL DEFAULT 'Europe/Madrid',
  cancellation_policy_hours   INTEGER NOT NULL DEFAULT 24,
  is_active                   BOOLEAN NOT NULL DEFAULT true,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_businesses_slug ON businesses(slug);
CREATE INDEX idx_businesses_owner ON businesses(owner_id);
CREATE INDEX idx_businesses_active ON businesses(is_active);

-- ============================================================
-- BUSINESS MEMBERS (users linked to a business with a role)
-- ============================================================
CREATE TABLE business_members (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role          TEXT NOT NULL CHECK (role IN ('owner', 'employee', 'customer')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, user_id)
);

CREATE INDEX idx_business_members_user ON business_members(user_id);
CREATE INDEX idx_business_members_business ON business_members(business_id);

-- ============================================================
-- EMPLOYEES (professionals that provide services)
-- ============================================================
CREATE TABLE employees (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  bio           TEXT,
  avatar_url    TEXT,
  phone         TEXT,
  email         TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_employees_business ON employees(business_id);
CREATE INDEX idx_employees_user ON employees(user_id);
CREATE INDEX idx_employees_active ON employees(is_active);

-- ============================================================
-- SERVICES
-- ============================================================
CREATE TABLE services (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id       UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  description       TEXT,
  price             INTEGER NOT NULL CHECK (price >= 0),  -- in cents
  duration_minutes  INTEGER NOT NULL CHECK (duration_minutes > 0),
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_services_business ON services(business_id);
CREATE INDEX idx_services_active ON services(is_active);

-- ============================================================
-- EMPLOYEE_SERVICES (many-to-many)
-- ============================================================
CREATE TABLE employee_services (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  service_id    UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, service_id)
);

CREATE INDEX idx_employee_services_employee ON employee_services(employee_id);
CREATE INDEX idx_employee_services_service ON employee_services(service_id);

-- ============================================================
-- BUSINESS_HOURS (regular weekly schedule per business)
-- ============================================================
CREATE TABLE business_hours (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  day_of_week   SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time     TIME NOT NULL DEFAULT '09:00',
  close_time    TIME NOT NULL DEFAULT '19:00',
  is_closed     BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, day_of_week)
);

CREATE INDEX idx_business_hours_business ON business_hours(business_id);

-- ============================================================
-- EMPLOYEE_HOURS (individual schedule overrides per employee)
-- ============================================================
CREATE TABLE employee_hours (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  day_of_week   SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time    TIME NOT NULL DEFAULT '09:00',
  end_time      TIME NOT NULL DEFAULT '19:00',
  is_day_off    BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, day_of_week)
);

CREATE INDEX idx_employee_hours_employee ON employee_hours(employee_id);

-- ============================================================
-- BLOCKED_TIMES (manual calendar blocks)
-- ============================================================
CREATE TABLE blocked_times (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  employee_id   UUID REFERENCES employees(id) ON DELETE CASCADE,
  start_time    TIMESTAMPTZ NOT NULL,
  end_time      TIMESTAMPTZ NOT NULL,
  reason        TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_time > start_time)
);

CREATE INDEX idx_blocked_times_business ON blocked_times(business_id);
CREATE INDEX idx_blocked_times_employee ON blocked_times(employee_id);
CREATE INDEX idx_blocked_times_range ON blocked_times USING gist (tstzrange(start_time, end_time));

-- ============================================================
-- CUSTOMERS (clients registered per business)
-- ============================================================
CREATE TABLE customers (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  email         TEXT,
  phone         TEXT,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, user_id)
);

CREATE INDEX idx_customers_business ON customers(business_id);
CREATE INDEX idx_customers_user ON customers(user_id);
CREATE INDEX idx_customers_email ON customers(business_id, email);

-- ============================================================
-- APPOINTMENTS
-- ============================================================
CREATE TABLE appointments (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  employee_id   UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
  service_id    UUID NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  customer_id   UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  start_time    TIMESTAMPTZ NOT NULL,
  end_time      TIMESTAMPTZ NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','confirmed','completed','cancelled','no_show')),
  price         INTEGER NOT NULL CHECK (price >= 0),  -- in cents
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_time > start_time),

  -- RACE CONDITION PROTECTION: no overlapping appointments for same employee
  EXCLUDE USING gist (
    employee_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
  ) WHERE (status NOT IN ('cancelled'))
);

CREATE INDEX idx_appointments_business ON appointments(business_id);
CREATE INDEX idx_appointments_employee ON appointments(employee_id);
CREATE INDEX idx_appointments_customer ON appointments(customer_id);
CREATE INDEX idx_appointments_start ON appointments(start_time);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_appointments_range ON appointments USING gist (tstzrange(start_time, end_time));

-- ============================================================
-- APPOINTMENT_STATUS_HISTORY
-- ============================================================
CREATE TABLE appointment_status_history (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  status          TEXT NOT NULL CHECK (status IN ('pending','confirmed','completed','cancelled','no_show')),
  changed_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_aph_appointment ON appointment_status_history(appointment_id);

-- ============================================================
-- REVIEWS
-- ============================================================
CREATE TABLE reviews (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id     UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  appointment_id  UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE UNIQUE,
  customer_id     UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  rating          SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment         TEXT,
  is_public       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_business ON reviews(business_id);
CREATE INDEX idx_reviews_customer ON reviews(customer_id);

-- ============================================================
-- SUBSCRIPTIONS (ready for future Stripe integration)
-- ============================================================
CREATE TABLE subscriptions (
  id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id             UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE UNIQUE,
  plan                    TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','business')),
  status                  TEXT NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active','inactive','past_due','cancelled')),
  current_period_start    TIMESTAMPTZ,
  current_period_end      TIMESTAMPTZ,
  stripe_customer_id      TEXT,
  stripe_subscription_id  TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS_LOG
-- ============================================================
CREATE TABLE notifications_log (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id       UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  appointment_id    UUID REFERENCES appointments(id) ON DELETE SET NULL,
  recipient_email   TEXT,
  recipient_phone   TEXT,
  type              TEXT NOT NULL,  -- 'confirmation', 'reminder', 'cancellation', 'modification'
  channel           TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email','whatsapp','sms')),
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed')),
  sent_at           TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_business ON notifications_log(business_id);
CREATE INDEX idx_notifications_appointment ON notifications_log(appointment_id);

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_businesses_updated_at
  BEFORE UPDATE ON businesses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_employees_updated_at
  BEFORE UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON services
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON appointments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- STATUS HISTORY TRIGGER (auto-record status changes)
-- ============================================================
CREATE OR REPLACE FUNCTION record_appointment_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO appointment_status_history (appointment_id, status, changed_by)
    VALUES (NEW.id, NEW.status, auth.uid());
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_appointment_status_history
  AFTER UPDATE ON appointments
  FOR EACH ROW EXECUTE FUNCTION record_appointment_status_change();

-- ============================================================
-- SAFE APPOINTMENT CREATION (prevents race conditions)
-- ============================================================
CREATE OR REPLACE FUNCTION create_appointment_safely(
  p_business_id   UUID,
  p_employee_id   UUID,
  p_service_id    UUID,
  p_customer_id   UUID,
  p_start_time    TIMESTAMPTZ,
  p_end_time      TIMESTAMPTZ,
  p_price         INTEGER,
  p_notes         TEXT DEFAULT NULL
)
RETURNS appointments
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_appointment appointments;
  v_conflict    INTEGER;
BEGIN
  -- Lock employee's appointments for this time range
  SELECT COUNT(*) INTO v_conflict
  FROM appointments
  WHERE employee_id = p_employee_id
    AND status NOT IN ('cancelled')
    AND tstzrange(start_time, end_time, '[)') && tstzrange(p_start_time, p_end_time, '[)')
  FOR UPDATE;

  IF v_conflict > 0 THEN
    RAISE EXCEPTION 'SLOT_TAKEN: Este horario ya no está disponible.';
  END IF;

  INSERT INTO appointments (
    business_id, employee_id, service_id, customer_id,
    start_time, end_time, price, notes, status
  ) VALUES (
    p_business_id, p_employee_id, p_service_id, p_customer_id,
    p_start_time, p_end_time, p_price, p_notes, 'confirmed'
  )
  RETURNING * INTO v_appointment;

  -- Record initial status
  INSERT INTO appointment_status_history (appointment_id, status)
  VALUES (v_appointment.id, 'confirmed');

  RETURN v_appointment;
END;
$$;

-- ============================================================
-- GET AVAILABLE SLOTS FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION get_available_slots(
  p_employee_id   UUID,
  p_service_id    UUID,
  p_date          DATE
)
RETURNS TABLE (slot_time TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_day_of_week   SMALLINT;
  v_start_time    TIME;
  v_end_time      TIME;
  v_duration      INTEGER;
  v_is_day_off    BOOLEAN;
  v_slot          TIMESTAMPTZ;
  v_slot_end      TIMESTAMPTZ;
  v_business_id   UUID;
BEGIN
  v_day_of_week := EXTRACT(DOW FROM p_date);

  -- Get service duration
  SELECT duration_minutes, business_id INTO v_duration, v_business_id
  FROM services WHERE id = p_service_id;

  -- Get employee hours for this day
  SELECT start_time, end_time, is_day_off INTO v_start_time, v_end_time, v_is_day_off
  FROM employee_hours
  WHERE employee_id = p_employee_id AND day_of_week = v_day_of_week;

  -- Fall back to business hours if no employee-specific schedule
  IF NOT FOUND OR v_is_day_off THEN
    IF v_is_day_off THEN
      RETURN;
    END IF;
    SELECT open_time, close_time, is_closed INTO v_start_time, v_end_time, v_is_day_off
    FROM business_hours
    WHERE business_id = v_business_id AND day_of_week = v_day_of_week;
    IF NOT FOUND OR v_is_day_off THEN
      RETURN;
    END IF;
  END IF;

  -- Generate slots in 30-minute increments
  v_slot := (p_date + v_start_time)::TIMESTAMPTZ AT TIME ZONE 'UTC';
  WHILE v_slot + (v_duration || ' minutes')::INTERVAL <= (p_date + v_end_time)::TIMESTAMPTZ AT TIME ZONE 'UTC' LOOP
    v_slot_end := v_slot + (v_duration || ' minutes')::INTERVAL;

    -- Check no conflict with existing appointments
    IF NOT EXISTS (
      SELECT 1 FROM appointments
      WHERE employee_id = p_employee_id
        AND status NOT IN ('cancelled')
        AND tstzrange(start_time, end_time, '[)') && tstzrange(v_slot, v_slot_end, '[)')
    )
    -- Check no conflict with blocked times
    AND NOT EXISTS (
      SELECT 1 FROM blocked_times
      WHERE (employee_id = p_employee_id OR employee_id IS NULL)
        AND tstzrange(start_time, end_time, '[)') && tstzrange(v_slot, v_slot_end, '[)')
    )
    -- Slot must be in the future
    AND v_slot > NOW()
    THEN
      slot_time := v_slot;
      RETURN NEXT;
    END IF;

    v_slot := v_slot + INTERVAL '30 minutes';
  END LOOP;
END;
$$;

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications_log ENABLE ROW LEVEL SECURITY;

-- Helper function: check if user is owner/employee of a business
CREATE OR REPLACE FUNCTION is_business_member(bid UUID, min_role TEXT DEFAULT 'employee')
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM business_members
    WHERE business_id = bid
      AND user_id = auth.uid()
      AND (
        CASE min_role
          WHEN 'owner'    THEN role = 'owner'
          WHEN 'employee' THEN role IN ('owner', 'employee')
          ELSE TRUE
        END
      )
  );
$$;

-- ── businesses ─────────────────────────────────────────────
CREATE POLICY "businesses_public_read"
  ON businesses FOR SELECT
  USING (is_active = true);

CREATE POLICY "businesses_owner_all"
  ON businesses FOR ALL
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- ── business_members ───────────────────────────────────────
CREATE POLICY "business_members_self_read"
  ON business_members FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "business_members_owner_manage"
  ON business_members FOR ALL
  USING (is_business_member(business_id, 'owner'))
  WITH CHECK (is_business_member(business_id, 'owner'));

-- ── employees ──────────────────────────────────────────────
CREATE POLICY "employees_public_read"
  ON employees FOR SELECT
  USING (is_active = true);

CREATE POLICY "employees_member_manage"
  ON employees FOR ALL
  USING (is_business_member(business_id, 'owner'))
  WITH CHECK (is_business_member(business_id, 'owner'));

-- ── services ───────────────────────────────────────────────
CREATE POLICY "services_public_read"
  ON services FOR SELECT
  USING (is_active = true);

CREATE POLICY "services_owner_manage"
  ON services FOR ALL
  USING (is_business_member(business_id, 'owner'))
  WITH CHECK (is_business_member(business_id, 'owner'));

-- ── employee_services ──────────────────────────────────────
CREATE POLICY "employee_services_public_read"
  ON employee_services FOR SELECT
  USING (true);

CREATE POLICY "employee_services_owner_manage"
  ON employee_services FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = employee_services.employee_id
        AND is_business_member(e.business_id, 'owner')
    )
  );

-- ── business_hours ─────────────────────────────────────────
CREATE POLICY "business_hours_public_read"
  ON business_hours FOR SELECT
  USING (true);

CREATE POLICY "business_hours_owner_manage"
  ON business_hours FOR ALL
  USING (is_business_member(business_id, 'owner'))
  WITH CHECK (is_business_member(business_id, 'owner'));

-- ── employee_hours ─────────────────────────────────────────
CREATE POLICY "employee_hours_public_read"
  ON employee_hours FOR SELECT
  USING (true);

CREATE POLICY "employee_hours_owner_manage"
  ON employee_hours FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM employees e
      WHERE e.id = employee_hours.employee_id
        AND is_business_member(e.business_id, 'owner')
    )
  );

-- ── blocked_times ──────────────────────────────────────────
CREATE POLICY "blocked_times_public_read"
  ON blocked_times FOR SELECT
  USING (true);

CREATE POLICY "blocked_times_owner_manage"
  ON blocked_times FOR ALL
  USING (is_business_member(business_id, 'owner'))
  WITH CHECK (is_business_member(business_id, 'owner'));

-- ── customers ──────────────────────────────────────────────
CREATE POLICY "customers_self_read"
  ON customers FOR SELECT
  USING (user_id = auth.uid() OR is_business_member(business_id, 'employee'));

CREATE POLICY "customers_self_insert"
  ON customers FOR INSERT
  WITH CHECK (user_id = auth.uid() OR is_business_member(business_id, 'employee'));

CREATE POLICY "customers_member_manage"
  ON customers FOR UPDATE
  USING (is_business_member(business_id, 'employee'));

-- ── appointments ───────────────────────────────────────────
CREATE POLICY "appointments_customer_read"
  ON appointments FOR SELECT
  USING (
    is_business_member(business_id, 'employee')
    OR EXISTS (
      SELECT 1 FROM customers c
      WHERE c.id = appointments.customer_id AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "appointments_customer_insert"
  ON appointments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM customers c
      WHERE c.id = appointments.customer_id AND c.user_id = auth.uid()
    )
    OR is_business_member(business_id, 'employee')
  );

CREATE POLICY "appointments_member_update"
  ON appointments FOR UPDATE
  USING (is_business_member(business_id, 'employee'));

-- ── appointment_status_history ─────────────────────────────
CREATE POLICY "aph_member_read"
  ON appointment_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM appointments a
      WHERE a.id = appointment_status_history.appointment_id
        AND is_business_member(a.business_id, 'employee')
    )
  );

-- ── reviews ────────────────────────────────────────────────
CREATE POLICY "reviews_public_read"
  ON reviews FOR SELECT
  USING (is_public = true);

CREATE POLICY "reviews_customer_insert"
  ON reviews FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM customers c
      WHERE c.id = reviews.customer_id AND c.user_id = auth.uid()
    )
  );

-- ── subscriptions ──────────────────────────────────────────
CREATE POLICY "subscriptions_owner_read"
  ON subscriptions FOR SELECT
  USING (is_business_member(business_id, 'owner'));

-- ── notifications_log ──────────────────────────────────────
CREATE POLICY "notifications_member_read"
  ON notifications_log FOR SELECT
  USING (is_business_member(business_id, 'employee'));
