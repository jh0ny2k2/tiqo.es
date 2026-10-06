import { beforeAll, describe, expect, it } from 'vitest'
import {
  createBusiness, createDb, createUser, hhmm, madrid, nextWeekday, rpc, rpcError, user,
  type BusinessFixture, type Db,
} from './harness'

const TUESDAY = 2

let db: Db
beforeAll(async () => {
  db = await createDb()
})

interface Apt { id: string; status: string; start_time: string; end_time: string; reschedule_count: number }

async function insertApt(f: BusinessFixture, start: string, end: string, extra: Record<string, unknown> = {}): Promise<string> {
  const row: Record<string, unknown> = {
    business_id: f.businessId, employee_id: f.employeeId, service_id: f.serviceId, customer_id: f.customerId,
    start_time: start, end_time: end, price: 1500, status: 'confirmed', ...extra,
  }
  const cols = Object.keys(row)
  const vals = Object.values(row)
  const res = await db.query<{ id: string }>(
    `INSERT INTO appointments (${cols.join(', ')}) VALUES (${vals.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, vals)
  return res.rows[0].id
}

const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString()

describe('cancel_appointment_by_customer', () => {
  it('cancela con antelación suficiente', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '10:30'))
    const [apt] = await rpc<Apt>(db, user(f.customerUserId), 'cancel_appointment_by_customer', { p_appointment_id: id })
    expect(apt.status).toBe('cancelled')
  })

  it('fuera del plazo de cancelación no deja (TOO_LATE)', async () => {
    const f = await createBusiness(db, { policyHours: 24 })
    const id = await insertApt(f, inHours(3), inHours(3.5))
    const msg = await rpcError(db, user(f.customerUserId), 'cancel_appointment_by_customer', { p_appointment_id: id })
    expect(msg).toContain('TOO_LATE')
  })

  it('nadie puede cancelar la cita de otro', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '10:30'))
    const stranger = await createUser(db, 'Extraño')
    const msg = await rpcError(db, user(stranger), 'cancel_appointment_by_customer', { p_appointment_id: id })
    expect(msg).toContain('NOT_FOUND')
  })
})

describe('reschedule_appointment_by_customer', () => {
  it('mueve la cita a otro hueco libre y reinicia los recordatorios', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '10:30'), { reminder_email_sent_at: new Date().toISOString() })

    const [apt] = await rpc<Apt & { reminder_email_sent_at: string | null }>(db, user(f.customerUserId),
      'reschedule_appointment_by_customer', { p_appointment_id: id, p_new_start: madrid(day, '16:00') })
    expect(hhmm(apt.start_time)).toBe('16:00')
    expect(hhmm(apt.end_time)).toBe('16:30')
    expect(apt.reschedule_count).toBe(1)
    expect(apt.reminder_email_sent_at).toBeNull()
  })

  it('puede moverla media hora aunque se solape con su hora actual', async () => {
    const f = await createBusiness(db, { durationMinutes: 60 })
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '11:00'))
    const [apt] = await rpc<Apt>(db, user(f.customerUserId), 'reschedule_appointment_by_customer',
      { p_appointment_id: id, p_new_start: madrid(day, '10:30') })
    expect(hhmm(apt.start_time)).toBe('10:30')
  })

  it('los huecos para cambiar incluyen los que solapan su cita, pero no su hora actual', async () => {
    const f = await createBusiness(db, { durationMinutes: 60 })
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '11:00'))
    const rows = await rpc<{ slot_time: string }>(db, user(f.customerUserId), 'get_reschedule_slots', { p_appointment_id: id, p_date: day })
    const times = rows.map((r) => hhmm(r.slot_time))
    expect(times).toContain('09:30')
    expect(times).toContain('10:30')
    expect(times).not.toContain('10:00')
  })

  it('otra persona no ve los huecos de mi cita', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '10:30'))
    const stranger = await createUser(db, 'Extraño')
    expect(await rpc(db, user(stranger), 'get_reschedule_slots', { p_appointment_id: id, p_date: day })).toEqual([])
  })

  it('no puede pisar la cita de otro cliente', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '10:30'))
    await insertApt(f, madrid(day, '12:00'), madrid(day, '12:30'))
    const msg = await rpcError(db, user(f.customerUserId), 'reschedule_appointment_by_customer',
      { p_appointment_id: id, p_new_start: madrid(day, '12:00') })
    expect(msg).toContain('SLOT_TAKEN')
  })

  it('no puede moverla fuera del horario', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '10:30'))
    const msg = await rpcError(db, user(f.customerUserId), 'reschedule_appointment_by_customer',
      { p_appointment_id: id, p_new_start: madrid(day, '22:00') })
    expect(msg).toContain('SLOT_TAKEN')
  })

  it('como mucho 2 cambios por cita', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '10:30'))
    const move = (t: string) => ({ p_appointment_id: id, p_new_start: madrid(day, t) })
    await rpc(db, user(f.customerUserId), 'reschedule_appointment_by_customer', move('11:00'))
    await rpc(db, user(f.customerUserId), 'reschedule_appointment_by_customer', move('12:00'))
    const msg = await rpcError(db, user(f.customerUserId), 'reschedule_appointment_by_customer', move('13:00'))
    expect(msg).toContain('LIMIT')
  })

  it('fuera del plazo no se puede cambiar', async () => {
    const f = await createBusiness(db, { policyHours: 24 })
    const id = await insertApt(f, inHours(3), inHours(3.5))
    const msg = await rpcError(db, user(f.customerUserId), 'reschedule_appointment_by_customer',
      { p_appointment_id: id, p_new_start: madrid(nextWeekday(TUESDAY), '10:00') })
    expect(msg).toContain('TOO_LATE')
  })

  it('una cita cancelada no se puede cambiar', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    const id = await insertApt(f, madrid(day, '10:00'), madrid(day, '10:30'), { status: 'cancelled' })
    const msg = await rpcError(db, user(f.customerUserId), 'reschedule_appointment_by_customer',
      { p_appointment_id: id, p_new_start: madrid(day, '11:00') })
    expect(msg).toContain('INVALID_STATUS')
  })
})
