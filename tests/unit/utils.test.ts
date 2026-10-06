import { describe, expect, it } from 'vitest'
import { formatDuration, formatPrice, formatTime, safeRedirectPath, slugify, zonedDateTime } from '@/lib/utils'

describe('horas en Madrid (el servidor va en UTC)', () => {
  it('invierno: las 10:00 en Madrid son las 9:00 UTC', () => {
    expect(new Date(zonedDateTime('2026-01-15', '10:00').getTime()).toISOString()).toBe('2026-01-15T09:00:00.000Z')
  })

  it('verano: las 10:00 en Madrid son las 8:00 UTC', () => {
    expect(new Date(zonedDateTime('2026-07-15', '10:00').getTime()).toISOString()).toBe('2026-07-15T08:00:00.000Z')
  })

  it('muestra la hora de Madrid aunque el instante venga en UTC', () => {
    expect(formatTime('2026-07-15T08:00:00.000Z')).toBe('10:00')
    expect(formatTime('2026-01-15T09:00:00.000Z')).toBe('10:00')
  })

  it('el día del cambio de hora (25 oct 2026) no se descoloca', () => {
    const ten = zonedDateTime('2026-10-25', '10:00')
    expect(formatTime(ten)).toBe('10:00')
    expect(new Date(ten.getTime()).toISOString()).toBe('2026-10-25T09:00:00.000Z')
  })
})

describe('formatos', () => {
  it('precios en euros con formato español', () => {
    expect(formatPrice(1500).replace(/\s/g, ' ')).toBe('15,00 €')
    expect(formatPrice(2999).replace(/\s/g, ' ')).toBe('29,99 €')
  })

  it('duraciones legibles', () => {
    expect(formatDuration(30)).toBe('30 min')
    expect(formatDuration(60)).toBe('1h')
    expect(formatDuration(90)).toBe('1h 30min')
  })

  it('slugs sin tildes ni símbolos', () => {
    expect(slugify('Barbería El Niño & Co')).toBe('barberia-el-nino-co')
  })
})

describe('safeRedirectPath (evita redirecciones a otras webs tras el login)', () => {
  it('acepta rutas internas', () => {
    expect(safeRedirectPath('/dashboard')).toBe('/dashboard')
    expect(safeRedirectPath('/negocio/x/reservar?service=1')).toBe('/negocio/x/reservar?service=1')
  })

  it('rechaza webs externas', () => {
    expect(safeRedirectPath('https://malo.com')).toBeNull()
    expect(safeRedirectPath('//malo.com')).toBeNull()
    expect(safeRedirectPath('/\\malo.com')).toBeNull()
    expect(safeRedirectPath(null)).toBeNull()
  })
})
