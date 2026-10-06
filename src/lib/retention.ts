/** "¿Por qué te vas?" options shown before cancelling. */
export const CANCEL_REASONS = [
  { id: 'too_expensive', label: 'Es demasiado caro' },
  { id: 'not_using', label: 'No lo estoy usando / no he tenido tiempo' },
  { id: 'too_complicated', label: 'Me resulta complicado' },
  { id: 'missing_features', label: 'Le falta algo que necesito' },
  { id: 'switched', label: 'Me cambio a otra aplicación' },
  { id: 'closing', label: 'Cierro el negocio o es temporada baja' },
  { id: 'other', label: 'Otro motivo' },
] as const

export type CancelReason = (typeof CANCEL_REASONS)[number]['id']
export type RetentionOffer = 'discount_50_3m' | 'pause_1m' | 'setup_help'

export function isCancelReason(v: unknown): v is CancelReason {
  return CANCEL_REASONS.some((r) => r.id === v)
}

/**
 * The one offer that fits the reason (or none). Each offer can be accepted
 * only once per owner, so `alreadyUsed` falls back to the next best option.
 */
export function retentionOfferFor(reason: CancelReason, alreadyUsed: ReadonlySet<RetentionOffer> = new Set()): RetentionOffer | null {
  const preferences: Record<CancelReason, RetentionOffer[]> = {
    too_expensive: ['discount_50_3m'],
    not_using: ['setup_help', 'pause_1m'],
    too_complicated: ['setup_help'],
    closing: ['pause_1m'],
    missing_features: [],
    switched: ['discount_50_3m'],
    other: [],
  }
  return preferences[reason].find((o) => !alreadyUsed.has(o)) ?? null
}
