import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { PGlite, type Transaction } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp'

/**
 * A real Postgres (PGlite, in-process) with the bits of Supabase our
 * migrations rely on: roles, auth.users, auth.uid()/auth.jwt() and storage.
 * Every migration in supabase/migrations runs in order, so the tests exercise
 * the same SQL that runs in production.
 */
const SUPABASE_SHIM = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;

  CREATE SCHEMA auth;
  CREATE TABLE auth.users (
    id UUID PRIMARY KEY,
    email TEXT,
    raw_user_meta_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$
    SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  CREATE FUNCTION auth.jwt() RETURNS JSONB LANGUAGE sql STABLE AS $$
    SELECT NULLIF(current_setting('request.jwt.claims', true), '')::jsonb
  $$;
  CREATE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$
    SELECT auth.jwt() ->> 'role'
  $$;

  CREATE SCHEMA storage;
  CREATE TABLE storage.buckets (id TEXT PRIMARY KEY, name TEXT, public BOOLEAN);
  CREATE TABLE storage.objects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bucket_id TEXT, name TEXT, owner UUID
  );
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

  GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
  GRANT SELECT ON auth.users TO service_role;
  -- Supabase's default privileges: RLS (not GRANTs) decides who sees what.
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
`

const MIGRATIONS_DIR = join(process.cwd(), 'supabase', 'migrations')

export type Db = PGlite
export type Tx = Transaction

export async function createDb(): Promise<Db> {
  const db = await PGlite.create({ extensions: { btree_gist, uuid_ossp } })
  await db.exec(`SET TIME ZONE 'UTC';`)
  await db.exec(SUPABASE_SHIM)
  for (const file of readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()) {
    try {
      await db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'))
    } catch (err) {
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`)
    }
  }
  return db
}

export interface Session {
  /** auth.uid(); null for an anonymous visitor. */
  userId: string | null
  role: 'anon' | 'authenticated' | 'service_role'
}

export const anon: Session = { userId: null, role: 'anon' }
export const service: Session = { userId: null, role: 'service_role' }
export const user = (userId: string): Session => ({ userId, role: 'authenticated' })

/**
 * Runs `fn` as that session (role + JWT claims), like a request through
 * PostgREST. Rolled back afterwards unless `commit` is true.
 */
export async function as<T>(db: Db, session: Session, fn: (tx: Tx) => Promise<T>, commit = true): Promise<T> {
  let result!: T
  const rollback = new Error('__rollback__')
  try {
    await db.transaction(async (tx) => {
      const claims = JSON.stringify({ sub: session.userId, role: session.role })
      await tx.query(`SELECT set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)`, [
        claims,
        session.userId ?? '',
      ])
      await tx.exec(`SET LOCAL ROLE ${session.role}`)
      result = await fn(tx)
      if (!commit) throw rollback
    })
  } catch (err) {
    if (err !== rollback) throw err
  }
  return result
}

/** Calls an RPC as that session and returns its rows. */
export async function rpc<T = Record<string, unknown>>(
  db: Db,
  session: Session,
  fn: string,
  args: Record<string, unknown> = {},
): Promise<T[]> {
  const names = Object.keys(args)
  const params = names.map((n, i) => `${n} => $${i + 1}`).join(', ')
  return as(db, session, async (tx) => {
    const res = await tx.query<T>(`SELECT * FROM ${fn}(${params})`, names.map((n) => args[n]))
    return res.rows
  })
}

/** Expects the RPC to fail with an error message containing `code`. */
export async function rpcError(db: Db, session: Session, fn: string, args: Record<string, unknown> = {}): Promise<string> {
  try {
    await rpc(db, session, fn, args)
  } catch (err) {
    return (err as Error).message
  }
  throw new Error(`${fn} should have failed`)
}

// ── Fixtures ──────────────────────────────────────────────────

export async function createUser(db: Db, name = 'Usuario'): Promise<string> {
  const id = randomUUID()
  await db.query(`INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)`, [
    id,
    `${id.slice(0, 8)}@test.tiqo`,
    JSON.stringify({ full_name: name }),
  ])
  return id
}

export interface BusinessFixture {
  ownerId: string
  businessId: string
  serviceId: string
  /** 30-minute service. */
  employeeId: string
  customerUserId: string
  customerId: string
}

/**
 * A business created the same way the app does (create_business RPC: trial,
 * default hours Mon–Fri 9–19, Sat 9–14, Sunday closed), with one 30-min
 * service, one professional and one customer with an account.
 */
export async function createBusiness(db: Db, opts: { durationMinutes?: number; policyHours?: number } = {}): Promise<BusinessFixture> {
  const ownerId = await createUser(db, 'Dueño Test')
  const slug = `test-${randomUUID().slice(0, 8)}`
  const [created] = await rpc<{ create_business: { id: string } }>(db, user(ownerId), 'create_business', {
    p_name: 'Barbería Test',
    p_slug: slug,
  })
  const businessId = created.create_business.id

  await db.query(`UPDATE businesses SET cancellation_policy_hours = $2 WHERE id = $1`, [businessId, opts.policyHours ?? 24])
  const service = await db.query<{ id: string }>(
    `INSERT INTO services (business_id, name, duration_minutes, price) VALUES ($1, 'Corte', $2, 1500) RETURNING id`,
    [businessId, opts.durationMinutes ?? 30],
  )
  const employee = await db.query<{ id: string }>(
    `INSERT INTO employees (business_id, name) VALUES ($1, 'Rubén') RETURNING id`,
    [businessId],
  )
  await db.query(`INSERT INTO employee_services (employee_id, service_id) VALUES ($1, $2)`, [
    employee.rows[0].id,
    service.rows[0].id,
  ])

  const customerUserId = await createUser(db, 'Laura García')
  const customer = await db.query<{ id: string }>(
    `INSERT INTO customers (business_id, user_id, name, email) VALUES ($1, $2, 'Laura García', 'laura@test.tiqo') RETURNING id`,
    [businessId, customerUserId],
  )

  return {
    ownerId,
    businessId,
    serviceId: service.rows[0].id,
    employeeId: employee.rows[0].id,
    customerUserId,
    customerId: customer.rows[0].id,
  }
}

// ── Dates (business timezone: Europe/Madrid) ────────────────────

/** YYYY-MM-DD of the next given weekday (0 = Sunday), at least 7 days ahead. */
export function nextWeekday(dow: number): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + 7)
  while (d.getUTCDay() !== dow) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** ISO instant of a Madrid wall-clock time on that date (e.g. '2026-10-13', '10:00'). */
export function madrid(date: string, time: string): string {
  // Offset for that date: +01:00 in winter, +02:00 in summer (CEST).
  const probe = new Date(`${date}T12:00:00Z`)
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(probe)
  const offset = Number(parts) - 12
  const [h, m] = time.split(':').map(Number)
  return new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)), h - offset, m)).toISOString()
}

/** "HH:MM" in Madrid of a timestamp returned by Postgres. */
export function hhmm(ts: string | Date): string {
  return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    new Date(ts),
  )
}
