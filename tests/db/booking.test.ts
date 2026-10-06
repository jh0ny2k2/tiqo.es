import { beforeAll, describe, expect, it } from 'vitest'
import {
  anon, createBusiness, createDb, createUser, madrid, nextWeekday, rpc, rpcError, service, user,
  type BusinessFixture, type Db,
} from './harness'

const TUESDAY = 2

let db: Db
beforeAll(async () => {
  db = await createDb()
})

interface Apt { id: string; status: string; price: number; start_time: string; end_time: string }

function book(f: BusinessFixture, start: string, end: string, overrides: Record<string, unknown> = {}) {
  return {
    p_business_id: f.businessId,
    p_employee_id: f.employeeId,
    p_service_id: f.serviceId,
    p_customer_id: f.customerId,
    p_start_time: start,
    p_end_time: end,
    p_price: 1500,
    ...overrides,
  }
}

describe('create_appointment_safely: cliente', () => {
  it('reserva un hueco libre y queda confirmada', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const [apt] = await rpc<Apt>(db, user(f.customerUserId), 'create_appointment_safely', book(f, madrid(day, '10:00'), madrid(day, '10:30')))
    expect(apt.status).toBe('confirmed')
  })

  it('el precio lo pone el servicio, no el navegador', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const [apt] = await rpc<Apt>(db, user(f.customerUserId), 'create_appointment_safely',
      book(f, madrid(day, '10:00'), madrid(day, '10:30'), { p_price: 1 }))
    expect(apt.price).toBe(1500)
  })

  it('dos clientes no pueden coger el mismo hueco', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    await rpc(db, user(f.customerUserId), 'create_appointment_safely', book(f, madrid(day, '10:00'), madrid(day, '10:30')))

    const otherUser = await createUser(db, 'Otro Cliente')
    const other = await db.query<{ id: string }>(
      `INSERT INTO customers (business_id, user_id, name) VALUES ($1, $2, 'Otro') RETURNING id`, [f.businessId, otherUser])
    const msg = await rpcError(db, user(otherUser), 'create_appointment_safely',
      book(f, madrid(day, '10:00'), madrid(day, '10:30'), { p_customer_id: other.rows[0].id }))
    expect(msg).toContain('SLOT_TAKEN')
  })

  it('no puede reservar fuera del horario (a las 7:00)', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const msg = await rpcError(db, user(f.customerUserId), 'create_appointment_safely', book(f, madrid(day, '07:00'), madrid(day, '07:30')))
    expect(msg).toContain('SLOT_TAKEN')
  })

  it('no puede reservar en una hora "torcida" que no se ofrece (10:10)', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const msg = await rpcError(db, user(f.customerUserId), 'create_appointment_safely', book(f, madrid(day, '10:10'), madrid(day, '10:40')))
    expect(msg).toContain('SLOT_TAKEN')
  })

  it('no puede alargar la cita más de lo que dura el servicio', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const msg = await rpcError(db, user(f.customerUserId), 'create_appointment_safely', book(f, madrid(day, '10:00'), madrid(day, '13:00')))
    expect(msg).toContain('SLOT_TAKEN')
  })

  it('no puede reservar durante una ausencia', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    await db.query(`INSERT INTO blocked_times (business_id, employee_id, start_time, end_time) VALUES ($1, $2, $3, $4)`,
      [f.businessId, f.employeeId, madrid(day, '09:00'), madrid(day, '12:00')])
    const msg = await rpcError(db, user(f.customerUserId), 'create_appointment_safely', book(f, madrid(day, '10:00'), madrid(day, '10:30')))
    expect(msg).toContain('SLOT_TAKEN')
  })

  it('no puede reservar en nombre de otro cliente', async () => {
    const f = await createBusiness(db)
    const intruder = await createUser(db, 'Intruso')
    const day = nextWeekday(TUESDAY)
    const msg = await rpcError(db, user(intruder), 'create_appointment_safely', book(f, madrid(day, '10:00'), madrid(day, '10:30')))
    expect(msg).toContain('FORBIDDEN')
  })

  it('un visitante sin sesión no puede reservar', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const msg = await rpcError(db, anon, 'create_appointment_safely', book(f, madrid(day, '10:00'), madrid(day, '10:30')))
    expect(msg).toMatch(/permission denied|FORBIDDEN/)
  })

  it('si el plan del negocio ha caducado, no acepta reservas', async () => {
    const f = await createBusiness(db)
    await db.query(`UPDATE subscriptions SET current_period_end = NOW() - INTERVAL '1 day' WHERE business_id = $1`, [f.businessId])
    const day = nextWeekday(TUESDAY)
    const msg = await rpcError(db, user(f.customerUserId), 'create_appointment_safely', book(f, madrid(day, '10:00'), madrid(day, '10:30')))
    expect(msg).toContain('BUSINESS_INACTIVE')
  })
})

describe('create_appointment_safely: negocio', () => {
  it('el dueño puede dar una cita fuera de horario (excepción)', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const [apt] = await rpc<Apt>(db, user(f.ownerId), 'create_appointment_safely', book(f, madrid(day, '20:00'), madrid(day, '20:30')))
    expect(apt.status).toBe('confirmed')
  })

  it('pero tampoco puede solapar dos citas del mismo profesional', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    await rpc(db, user(f.ownerId), 'create_appointment_safely', book(f, madrid(day, '20:00'), madrid(day, '20:30')))
    const msg = await rpcError(db, user(f.ownerId), 'create_appointment_safely', book(f, madrid(day, '20:15'), madrid(day, '20:45')))
    expect(msg).toMatch(/SLOT_TAKEN|conflicting key value|exclusion/)
  })

  it('la API (service role) puede importar citas', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const [apt] = await rpc<Apt>(db, service, 'create_appointment_safely', book(f, madrid(day, '08:00'), madrid(day, '08:30')))
    expect(apt.id).toBeTruthy()
  })

  it('el dueño de otro negocio no puede meter citas aquí', async () => {
    const f = await createBusiness(db)
    const other = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const msg = await rpcError(db, user(other.ownerId), 'create_appointment_safely', book(f, madrid(day, '10:00'), madrid(day, '10:30')))
    expect(msg).toContain('FORBIDDEN')
  })
})
