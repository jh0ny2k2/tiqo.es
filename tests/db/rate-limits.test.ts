import { beforeAll, describe, expect, it } from 'vitest'
import { anon, createBusiness, createDb, madrid, nextWeekday, rpc, rpcError, service, user, type Db } from './harness'

let db: Db
beforeAll(async () => {
  db = await createDb()
})

interface Hit { allowed: boolean; rule_limit: number; remaining: number; reset_seconds: number }

const hit = async (rules: { bucket: string; limit: number; window: number }[]) =>
  (await rpc<Hit>(db, service, 'rate_limit_hit', { p_rules: JSON.stringify(rules) }))[0]

describe('rate_limit_hit', () => {
  it('deja pasar hasta el límite y bloquea a partir de ahí', async () => {
    const rule = [{ bucket: 'test:a', limit: 3, window: 3600 }]
    expect((await hit(rule)).remaining).toBe(2)
    expect((await hit(rule)).remaining).toBe(1)
    expect((await hit(rule)).allowed).toBe(true)
    const blocked = await hit(rule)
    expect(blocked.allowed).toBe(false)
    expect(blocked.remaining).toBe(0)
    expect(blocked.reset_seconds).toBeGreaterThan(0)
    expect(blocked.reset_seconds).toBeLessThanOrEqual(3600)
  })

  it('cada clave tiene su propio contador', async () => {
    for (let i = 0; i < 3; i++) await hit([{ bucket: 'test:b', limit: 2, window: 3600 }])
    expect((await hit([{ bucket: 'test:c', limit: 2, window: 3600 }])).allowed).toBe(true)
  })

  it('con varias reglas manda la más estricta (por minuto y por hora)', async () => {
    const rules = [
      { bucket: 'test:d:m', limit: 10, window: 3600 },
      { bucket: 'test:d:h', limit: 2, window: 3600 },
    ]
    await hit(rules)
    expect((await hit(rules)).remaining).toBe(0)
    const blocked = await hit(rules)
    expect(blocked.allowed).toBe(false)
    expect(blocked.rule_limit).toBe(2)
  })

  it('solo el servidor puede usarlo (ni visitantes ni usuarios)', async () => {
    const f = await createBusiness(db)
    const args = { p_rules: JSON.stringify([{ bucket: 'x', limit: 1, window: 3600 }]) }
    expect(await rpcError(db, anon, 'rate_limit_hit', args)).toContain('permission denied')
    expect(await rpcError(db, user(f.customerUserId), 'rate_limit_hit', args)).toContain('permission denied')
  })
})

describe('un cliente no puede acaparar la agenda', () => {
  it('máximo 6 citas pendientes en el mismo negocio', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(2)
    const book = (t: string) => ({
      p_business_id: f.businessId, p_employee_id: f.employeeId, p_service_id: f.serviceId, p_customer_id: f.customerId,
      p_start_time: madrid(day, t), p_end_time: madrid(day, t.replace(':00', ':30')), p_price: 1500,
    })
    for (const t of ['09:00', '10:00', '11:00', '12:00', '13:00', '15:00']) {
      await rpc(db, user(f.customerUserId), 'create_appointment_safely', book(t))
    }
    expect(await rpcError(db, user(f.customerUserId), 'create_appointment_safely', book('16:00'))).toContain('TOO_MANY')
  })

  it('el negocio sí puede darle más citas', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(3)
    for (const t of ['09:00', '10:00', '11:00', '12:00', '13:00', '15:00', '16:00']) {
      await rpc(db, user(f.ownerId), 'create_appointment_safely', {
        p_business_id: f.businessId, p_employee_id: f.employeeId, p_service_id: f.serviceId, p_customer_id: f.customerId,
        p_start_time: madrid(day, t), p_end_time: madrid(day, t.replace(':00', ':30')), p_price: 1500,
      })
    }
    const res = await db.query(`SELECT count(*)::int AS n FROM appointments WHERE customer_id = $1`, [f.customerId])
    expect((res.rows[0] as { n: number }).n).toBe(7)
  })
})
