-- ============================================================
-- DEMO DATA SEED
-- Run AFTER creating a user via Supabase Auth
-- Replace 'YOUR_USER_ID' with the actual user UUID
-- ============================================================

-- Demo business
INSERT INTO businesses (id, owner_id, name, slug, description, phone, email, address, city, category)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'YOUR_USER_ID',
  'Barbería Clásica Madrid',
  'barberia-clasica-madrid',
  'La mejor barbería del barrio. Cortes clásicos y modernos con los mejores profesionales.',
  '+34 600 000 001',
  'hola@barberia-clasica.com',
  'Calle Mayor 1, Madrid',
  'Madrid',
  'barbershop'
);

-- Owner membership
INSERT INTO business_members (business_id, user_id, role)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'YOUR_USER_ID',
  'owner'
);

-- Subscription (free plan)
INSERT INTO subscriptions (business_id, plan, status)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'free',
  'active'
);

-- Business hours (Mon-Sat, closed Sun)
INSERT INTO business_hours (business_id, day_of_week, open_time, close_time, is_closed) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 0, '10:00', '18:00', true),   -- Sun closed
  ('aaaaaaaa-0000-0000-0000-000000000001', 1, '09:00', '20:00', false),  -- Mon
  ('aaaaaaaa-0000-0000-0000-000000000001', 2, '09:00', '20:00', false),  -- Tue
  ('aaaaaaaa-0000-0000-0000-000000000001', 3, '09:00', '20:00', false),  -- Wed
  ('aaaaaaaa-0000-0000-0000-000000000001', 4, '09:00', '20:00', false),  -- Thu
  ('aaaaaaaa-0000-0000-0000-000000000001', 5, '09:00', '20:00', false),  -- Fri
  ('aaaaaaaa-0000-0000-0000-000000000001', 6, '10:00', '15:00', false);  -- Sat

-- Employees
INSERT INTO employees (id, business_id, name, bio, is_active) VALUES
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'Carlos García', 'Maestro barbero con 15 años de experiencia. Especialista en cortes clásicos y afeitados tradicionales.', true),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'Miguel Torres', 'Barbero moderno, experto en fades y degradados. Siempre al día con las últimas tendencias.', true),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'Ana Ruiz', 'Estilista especializada en tratamientos capilares y coloraciones.', true);

-- Employee hours (all same schedule)
INSERT INTO employee_hours (employee_id, day_of_week, start_time, end_time, is_day_off)
SELECT e.id, h.day_of_week, '09:00', '20:00', false
FROM employees e
CROSS JOIN generate_series(1, 5) AS h(day_of_week)
WHERE e.business_id = 'aaaaaaaa-0000-0000-0000-000000000001';

-- Day off on Sunday for all
INSERT INTO employee_hours (employee_id, day_of_week, start_time, end_time, is_day_off)
SELECT e.id, 0, '09:00', '18:00', true
FROM employees e
WHERE e.business_id = 'aaaaaaaa-0000-0000-0000-000000000001';

-- Saturday for all
INSERT INTO employee_hours (employee_id, day_of_week, start_time, end_time, is_day_off)
SELECT e.id, 6, '10:00', '15:00', false
FROM employees e
WHERE e.business_id = 'aaaaaaaa-0000-0000-0000-000000000001';

-- Services (price in cents)
INSERT INTO services (id, business_id, name, description, price, duration_minutes, is_active) VALUES
  ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'Corte de pelo', 'Corte clásico o moderno adaptado a tu estilo.', 1500, 30, true),
  ('cccccccc-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'Corte + barba', 'Corte de pelo y arreglo completo de barba.', 2200, 45, true),
  ('cccccccc-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'Arreglo de barba', 'Perfilado, afeitado y cuidado de barba.', 1200, 30, true),
  ('cccccccc-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'Afeitado clásico', 'Afeitado tradicional con navaja y toalla caliente.', 1800, 45, true),
  ('cccccccc-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'Tratamiento capilar', 'Hidratación profunda y tratamiento del cuero cabelludo.', 2500, 60, true);

-- Assign all services to Carlos and Miguel
INSERT INTO employee_services (employee_id, service_id)
SELECT 'bbbbbbbb-0000-0000-0000-000000000001', id FROM services WHERE business_id = 'aaaaaaaa-0000-0000-0000-000000000001';

INSERT INTO employee_services (employee_id, service_id)
SELECT 'bbbbbbbb-0000-0000-0000-000000000002', id FROM services WHERE business_id = 'aaaaaaaa-0000-0000-0000-000000000001';

-- Assign only tratamiento capilar to Ana
INSERT INTO employee_services (employee_id, service_id)
VALUES ('bbbbbbbb-0000-0000-0000-000000000003', 'cccccccc-0000-0000-0000-000000000005');
