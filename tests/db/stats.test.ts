import { beforeAll, describe, expect, it } from 'vitest'
import { createBusiness, createDb, madrid, rpc, rpcError, user, type BusinessFixture, type Db } from './harness'

let db: Db
beforeAll(async () => {
  db = await createDb()
})

/** A past Tuesday, 3–4 weeks ago. */
function pastTuesday(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - 21)
  while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

const daysAgo = (n: number, plusMinutes = 0) => new Date(Date.now() - n * 86_400_000 + plusMinutes * 60_000).toISOString()

async function apt(f: BusinessFixture, start: string, end: string, status = 'completed', customerId = f.customerId, employeeId = f.employeeId) {
  await db.query(
    `INSERT INTO appointments (business_id, employee_id, service_id, customer_id, start_time, end_time, price, status)
     VALUES ($1, $2, $3, $4, $5, $6, 1500, $7)`,
    [f.businessId, employeeId, f.serviceId, customerId, start, end, status],
  )
}

async function customer(f: BusinessFixture, name: string): Promise<string> {
  const r = await db.query<{ id: string }>(`INSERT INTO customers (business_id, name) VALUES ($1, $2) RETURNING id`, [f.businessId, name])
  return r.rows[0].id
}

interface Occ { dow: number; hour: number; available_minutes: number; booked_minutes: number }
const occupancy = async (f: BusinessFixture, day: string) =>
  rpc<Occ>(db, user(f.ownerId), 'business_occupancy', { bid: f.businessId, p_from: day, p_to: day })

describe('ocupación por franja', () => {
  it('cuenta los minutos libres del horario y los reservados', async () => {
    const f = await createBusiness(db)
    const day = pastTuesday()
    await apt(f, madrid(day, '10:00'), madrid(day, '11:00'))
    await apt(f, madrid(day, '12:30'), madrid(day, '13:00'))
    const rows = await occupancy(f, day)
    expect(rows.map((r) => r.hour)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18])
    const at = (h: number) => rows.find((r) => r.hour === h)!
    expect(at(10)).toMatchObject({ dow: 2, available_minutes: 60, booked_minutes: 60 })
    expect(at(12)).toMatchObject({ available_minutes: 60, booked_minutes: 30 })
    expect(at(9).booked_minutes).toBe(0)
  })

  it('no cuenta el descanso ni las ausencias como tiempo disponible', async () => {
    const f = await createBusiness(db)
    const day = pastTuesday()
    await db.query(
      `INSERT INTO employee_hours (employee_id, day_of_week, start_time, end_time, break_start, break_end) VALUES ($1, 2, '09:00', '19:00', '14:00', '15:00')`,
      [f.employeeId])
    await db.query(`INSERT INTO blocked_times (business_id, employee_id, start_time, end_time) VALUES ($1, $2, $3, $4)`,
      [f.businessId, f.employeeId, madrid(day, '16:00'), madrid(day, '16:30')])
    const rows = await occupancy(f, day)
    expect(rows.find((r) => r.hour === 14)).toBeUndefined()
    expect(rows.find((r) => r.hour === 16)!.available_minutes).toBe(30)
  })

  it('suma el tiempo de todos los profesionales', async () => {
    const f = await createBusiness(db)
    await db.query(`UPDATE subscriptions SET plan = 'pro', status = 'active' WHERE business_id = $1`, [f.businessId])
    await db.query(`INSERT INTO employees (business_id, name) VALUES ($1, 'Segundo')`, [f.businessId])
    const rows = await occupancy(f, pastTuesday())
    expect(rows.find((r) => r.hour === 10)!.available_minutes).toBe(120)
  })

  it('las citas canceladas no ocupan', async () => {
    const f = await createBusiness(db)
    const day = pastTuesday()
    await apt(f, madrid(day, '10:00'), madrid(day, '11:00'), 'cancelled')
    expect((await occupancy(f, day)).find((r) => r.hour === 10)!.booked_minutes).toBe(0)
  })

  it('otro negocio no puede ver tu ocupación', async () => {
    const f = await createBusiness(db)
    const other = await createBusiness(db)
    const day = pastTuesday()
    expect(await rpcError(db, user(other.ownerId), 'business_occupancy', { bid: f.businessId, p_from: day, p_to: day })).toContain('FORBIDDEN')
  })
})

describe('clientes nuevos y que repiten', () => {
  it('separa cada mes a los que vienen por primera vez de los que vuelven', async () => {
    const f = await createBusiness(db)
    const ana = await customer(f, 'Ana')
    const beto = await customer(f, 'Beto')
    await apt(f, daysAgo(95), daysAgo(95, 30), 'completed', ana)
    await apt(f, daysAgo(1), daysAgo(1, 30), 'completed', ana)
    await apt(f, daysAgo(2), daysAgo(2, 30), 'completed', beto)
    await apt(f, daysAgo(3), daysAgo(3, 30), 'no_show', f.customerId)

    const rows = await rpc<{ month: string; new_customers: number; returning_customers: number }>(
      db, user(f.ownerId), 'business_customer_months', { bid: f.businessId, p_months: 6 })
    expect(rows).toHaveLength(6)
    const totals = rows.reduce((t, r) => ({ n: t.n + r.new_customers, r: t.r + r.returning_customers }), { n: 0, r: 0 })
    expect(totals).toEqual({ n: 2, r: 1 }) // Ana y Beto nuevos (cada uno en su mes); Ana vuelve
  })

  it('% que vuelve: de los que vinieron hace más de 2 meses', async () => {
    const f = await createBusiness(db)
    const ana = await customer(f, 'Ana')
    const carla = await customer(f, 'Carla')
    await apt(f, daysAgo(90), daysAgo(90, 30), 'completed', ana)
    await apt(f, daysAgo(30), daysAgo(30, 30), 'completed', ana)
    await apt(f, daysAgo(70), daysAgo(70, 30), 'completed', carla)
    const [r] = await rpc<{ eligible: number; returned: number }>(db, user(f.ownerId), 'business_repeat_rate', { bid: f.businessId })
    expect(r).toEqual({ eligible: 2, returned: 1 })
  })
})
