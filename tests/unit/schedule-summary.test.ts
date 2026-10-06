import { describe, expect, it } from 'vitest'
import { scheduleSummary } from '@/components/dashboard/employee-schedule'

const day = (d: number, start: string, end: string, off = false) => ({
  day_of_week: d as 0, start_time: `${start}:00`, end_time: `${end}:00`, is_day_off: off, break_start: null, break_end: null,
})

describe('resumen del horario en la tarjeta del empleado', () => {
  it('sin horario propio sigue al local', () => {
    expect(scheduleSummary([])).toBe('Igual que el local')
  })

  it('agrupa días seguidos con el mismo horario', () => {
    const hours = [1, 2, 3, 4, 5].map((d) => day(d, '16:00', '21:00')).concat([day(6, '09:00', '14:00'), day(0, '09:00', '14:00', true)])
    expect(scheduleSummary(hours)).toBe('L–V 16:00–21:00 · S 09:00–14:00')
  })

  it('no junta días que no son seguidos', () => {
    const hours = [day(1, '10:00', '14:00'), day(2, '10:00', '14:00', true), day(3, '10:00', '14:00')]
    expect(scheduleSummary(hours)).toBe('L 10:00–14:00 · X 10:00–14:00')
  })

  it('avisa si no trabaja ningún día', () => {
    expect(scheduleSummary([day(1, '09:00', '19:00', true)])).toBe('No trabaja ningún día')
  })
})
