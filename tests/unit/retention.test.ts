import { describe, expect, it } from 'vitest'
import { isCancelReason, retentionOfferFor, type RetentionOffer } from '@/lib/retention'

describe('oferta para quedarse según el motivo de baja', () => {
  it('"es caro" → 50 % durante 3 meses', () => {
    expect(retentionOfferFor('too_expensive')).toBe('discount_50_3m')
  })

  it('"cierro / temporada baja" → pausar un mes', () => {
    expect(retentionOfferFor('closing')).toBe('pause_1m')
  })

  it('"me resulta complicado" → ayuda para configurarlo', () => {
    expect(retentionOfferFor('too_complicated')).toBe('setup_help')
  })

  it('"me falta algo" → sin oferta (le preguntamos qué)', () => {
    expect(retentionOfferFor('missing_features')).toBeNull()
  })

  it('cada oferta solo una vez: si ya usó el descuento, no se repite', () => {
    expect(retentionOfferFor('too_expensive', new Set<RetentionOffer>(['discount_50_3m']))).toBeNull()
  })

  it('si ya usó la ayuda, a "no lo uso" le ofrecemos la pausa', () => {
    expect(retentionOfferFor('not_using', new Set<RetentionOffer>(['setup_help']))).toBe('pause_1m')
  })

  it('solo acepta motivos conocidos', () => {
    expect(isCancelReason('too_expensive')).toBe(true)
    expect(isCancelReason('hack')).toBe(false)
  })
})
