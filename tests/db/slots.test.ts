import { beforeAll, describe, expect, it } from 'vitest'
import { anon, createBusiness, createDb, hhmm, madrid, nextWeekday, rpc, type Db } from './harness'

const TUESDAY = 2
const SATURDAY = 6
const SUNDAY = 0

let db: Db
beforeAll(async () => {
  db = await createDb()
})

async function slots(employeeId: string, serviceId: string, date: string): Promise<string[]> {
  const rows = await rpc<{ slot_time: string }>(db, anon, 'get_available_slots', {
    p_employee_id: employeeId,
    p_service_id: serviceId,
    p_date: date,
  })
  return rows.map((r) => hhmm(r.slot_time))
}

describe('get_available_slots: horario del local', () => {
  it('ofrece huecos cada 30 min dentro del horario (L–V 9:00–19:00)', async () => {
    const f = await createBusiness(db)
    const s = await slots(f.employeeId, f.serviceId, nextWeekday(TUESDAY))
    expect(s[0]).toBe('09:00')
    expect(s.at(-1)).toBe('18:30')
    expect(s).toHaveLength(20)
  })

  it('el último hueco deja terminar el servicio antes del cierre', async () => {
    const f = await createBusiness(db, { durationMinutes: 60 })
    const s = await slots(f.employeeId, f.serviceId, nextWeekday(TUESDAY))
    expect(s.at(-1)).toBe('18:00')
  })

  it('sábado solo por la mañana (9:00–14:00)', async () => {
    const f = await createBusiness(db)
    const s = await slots(f.employeeId, f.serviceId, nextWeekday(SATURDAY))
    expect(s[0]).toBe('09:00')
    expect(s.at(-1)).toBe('13:30')
  })

  it('domingo cerrado: ningún hueco', async () => {
    const f = await createBusiness(db)
    expect(await slots(f.employeeId, f.serviceId, nextWeekday(SUNDAY))).toEqual([])
  })

  it('no ofrece días pasados', async () => {
    const f = await createBusiness(db)
    expect(await slots(f.employeeId, f.serviceId, '2020-01-07')).toEqual([])
  })
})

describe('get_available_slots: horario propio del profesional', () => {
  it('si solo viene por las tardes, no se le puede reservar por la mañana', async () => {
    const f = await createBusiness(db)
    await db.query(
      `INSERT INTO employee_hours (employee_id, day_of_week, start_time, end_time) VALUES ($1, $2, '16:00', '21:00')`,
      [f.employeeId, TUESDAY],
    )
    const s = await slots(f.employeeId, f.serviceId, nextWeekday(TUESDAY))
    expect(s[0]).toBe('16:00')
    expect(s.at(-1)).toBe('20:30')
    expect(s).not.toContain('10:00')
  })

  it('su día libre no tiene huecos aunque el local abra', async () => {
    const f = await createBusiness(db)
    await db.query(
      `INSERT INTO employee_hours (employee_id, day_of_week, is_day_off) VALUES ($1, $2, true)`,
      [f.employeeId, TUESDAY],
    )
    expect(await slots(f.employeeId, f.serviceId, nextWeekday(TUESDAY))).toEqual([])
  })

  it('respeta el descanso (comida de 14:00 a 15:00)', async () => {
    const f = await createBusiness(db, { durationMinutes: 60 })
    await db.query(
      `INSERT INTO employee_hours (employee_id, day_of_week, start_time, end_time, break_start, break_end)
       VALUES ($1, $2, '09:00', '19:00', '14:00', '15:00')`,
      [f.employeeId, TUESDAY],
    )
    const s = await slots(f.employeeId, f.serviceId, nextWeekday(TUESDAY))
    expect(s).toContain('13:00')
    expect(s).not.toContain('13:30') // terminaría a las 14:30, dentro del descanso
    expect(s).not.toContain('14:00')
    expect(s).not.toContain('14:30')
    expect(s).toContain('15:00')
  })

  it('los días sin fila propia siguen el horario del local', async () => {
    const f = await createBusiness(db)
    await db.query(
      `INSERT INTO employee_hours (employee_id, day_of_week, start_time, end_time) VALUES ($1, $2, '16:00', '21:00')`,
      [f.employeeId, TUESDAY],
    )
    const s = await slots(f.employeeId, f.serviceId, nextWeekday(SATURDAY))
    expect(s[0]).toBe('09:00')
  })
})

describe('get_available_slots: citas y ausencias', () => {
  it('una cita ocupa su hueco (y los que se solapan)', async () => {
    const f = await createBusiness(db, { durationMinutes: 60 })
    const day = nextWeekday(TUESDAY)
    await db.query(
      `INSERT INTO appointments (business_id, employee_id, service_id, customer_id, start_time, end_time, price, status)
       VALUES ($1, $2, $3, $4, $5, $6, 1500, 'confirmed')`,
      [f.businessId, f.employeeId, f.serviceId, f.customerId, madrid(day, '10:00'), madrid(day, '11:00')],
    )
    const s = await slots(f.employeeId, f.serviceId, day)
    expect(s).not.toContain('09:30')
    expect(s).not.toContain('10:00')
    expect(s).not.toContain('10:30')
    expect(s).toContain('09:00')
    expect(s).toContain('11:00')
  })

  it('una cita cancelada libera el hueco', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    await db.query(
      `INSERT INTO appointments (business_id, employee_id, service_id, customer_id, start_time, end_time, price, status)
       VALUES ($1, $2, $3, $4, $5, $6, 1500, 'cancelled')`,
      [f.businessId, f.employeeId, f.serviceId, f.customerId, madrid(day, '10:00'), madrid(day, '10:30')],
    )
    expect(await slots(f.employeeId, f.serviceId, day)).toContain('10:00')
  })

  it('una ausencia del profesional bloquea esas horas', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    await db.query(
      `INSERT INTO blocked_times (business_id, employee_id, start_time, end_time) VALUES ($1, $2, $3, $4)`,
      [f.businessId, f.employeeId, madrid(day, '10:00'), madrid(day, '12:00')],
    )
    const s = await slots(f.employeeId, f.serviceId, day)
    expect(s).toContain('09:30')
    expect(s).not.toContain('10:00')
    expect(s).not.toContain('11:30')
    expect(s).toContain('12:00')
  })

  it('el local cerrado (vacaciones) bloquea el día entero', async () => {
    const f = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    await db.query(
      `INSERT INTO blocked_times (business_id, employee_id, start_time, end_time) VALUES ($1, NULL, $2, $3)`,
      [f.businessId, madrid(day, '00:00'), madrid(day, '23:59')],
    )
    expect(await slots(f.employeeId, f.serviceId, day)).toEqual([])
  })

  it('las ausencias de otro negocio no afectan', async () => {
    const f = await createBusiness(db)
    const other = await createBusiness(db)
    const day = nextWeekday(TUESDAY)
    await db.query(
      `INSERT INTO blocked_times (business_id, employee_id, start_time, end_time) VALUES ($1, NULL, $2, $3)`,
      [other.businessId, madrid(day, '00:00'), madrid(day, '23:59')],
    )
    expect(await slots(f.employeeId, f.serviceId, day)).toHaveLength(20)
  })
})
