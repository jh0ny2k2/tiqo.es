import { beforeAll, describe, expect, it } from 'vitest'
import { anon, createBusiness, createDb, hhmm, madrid, nextWeekday, rpc, rpcError, user, type Db } from './harness'

const TUESDAY = 2

let db: Db
beforeAll(async () => {
  db = await createDb()
})

describe('duración distinta por profesional', () => {
  it('sin duración propia usa la del servicio', async () => {
    const f = await createBusiness(db, { durationMinutes: 30 })
    const [r] = await rpc<{ service_duration_for: number }>(db, anon, 'service_duration_for', { p_employee_id: f.employeeId, p_service_id: f.serviceId })
    expect(r.service_duration_for).toBe(30)
  })

  it('con duración propia, los huecos tienen en cuenta que tarda más', async () => {
    const f = await createBusiness(db, { durationMinutes: 30 })
    await db.query(`UPDATE employee_services SET duration_minutes = 45 WHERE employee_id = $1`, [f.employeeId])
    const slots = (await rpc<{ slot_time: string }>(db, anon, 'get_available_slots', {
      p_employee_id: f.employeeId, p_service_id: f.serviceId, p_date: nextWeekday(TUESDAY),
    })).map((r) => hhmm(r.slot_time))
    // Cierra a las 19:00: con 45 min el último hueco es 18:00 (18:30 + 45 se pasaría).
    expect(slots.at(-1)).toBe('18:00')
  })

  it('la reserva del cliente dura lo que tarda ese profesional', async () => {
    const f = await createBusiness(db, { durationMinutes: 30 })
    await db.query(`UPDATE employee_services SET duration_minutes = 45 WHERE employee_id = $1`, [f.employeeId])
    const day = nextWeekday(TUESDAY)
    const book = (end: string) => ({
      p_business_id: f.businessId, p_employee_id: f.employeeId, p_service_id: f.serviceId, p_customer_id: f.customerId,
      p_start_time: madrid(day, '10:00'), p_end_time: madrid(day, end), p_price: 1500,
    })
    // Con la duración del servicio (30 min) se rechaza: no es lo que dura con él.
    expect(await rpcError(db, user(f.customerUserId), 'create_appointment_safely', book('10:30'))).toContain('SLOT_TAKEN')
    const [apt] = await rpc<{ end_time: string }>(db, user(f.customerUserId), 'create_appointment_safely', book('10:45'))
    expect(hhmm(apt.end_time)).toBe('10:45')
  })

  it('un hueco de 30 min libre no sirve si con él son 45', async () => {
    const f = await createBusiness(db, { durationMinutes: 30 })
    await db.query(`UPDATE employee_services SET duration_minutes = 45 WHERE employee_id = $1`, [f.employeeId])
    const day = nextWeekday(TUESDAY)
    await db.query(
      `INSERT INTO appointments (business_id, employee_id, service_id, customer_id, start_time, end_time, price, status)
       VALUES ($1, $2, $3, $4, $5, $6, 1500, 'confirmed')`,
      [f.businessId, f.employeeId, f.serviceId, f.customerId, madrid(day, '10:30'), madrid(day, '11:00')],
    )
    const slots = (await rpc<{ slot_time: string }>(db, anon, 'get_available_slots', {
      p_employee_id: f.employeeId, p_service_id: f.serviceId, p_date: day,
    })).map((r) => hhmm(r.slot_time))
    expect(slots).not.toContain('10:00') // 10:00–10:45 pisaría la cita de las 10:30
    expect(slots).toContain('09:30') // 9:30–10:15 sí cabe
  })

  it('al cambiar de hora, la cita mantiene la duración del profesional', async () => {
    const f = await createBusiness(db, { durationMinutes: 30 })
    await db.query(`UPDATE employee_services SET duration_minutes = 45 WHERE employee_id = $1`, [f.employeeId])
    const day = nextWeekday(TUESDAY)
    const ins = await db.query<{ id: string }>(
      `INSERT INTO appointments (business_id, employee_id, service_id, customer_id, start_time, end_time, price, status)
       VALUES ($1, $2, $3, $4, $5, $6, 1500, 'confirmed') RETURNING id`,
      [f.businessId, f.employeeId, f.serviceId, f.customerId, madrid(day, '10:00'), madrid(day, '10:45')],
    )
    const [apt] = await rpc<{ start_time: string; end_time: string }>(db, user(f.customerUserId), 'reschedule_appointment_by_customer', {
      p_appointment_id: ins.rows[0].id, p_new_start: madrid(day, '16:00'),
    })
    expect([hhmm(apt.start_time), hhmm(apt.end_time)]).toEqual(['16:00', '16:45'])
  })
})
