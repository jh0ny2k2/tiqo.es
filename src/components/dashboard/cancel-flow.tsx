'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Gift, PauseCircle, LifeBuoy, CheckCircle2, RotateCcw } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CANCEL_REASONS, type CancelReason, type RetentionOffer } from '@/lib/retention'
import { acceptRetentionOffer, confirmCancellation, getRetentionOffer, resumeSubscription } from '@/app/dashboard/billing/cancel-actions'

const OFFERS: Record<RetentionOffer, { icon: typeof Gift; title: string; text: string; cta: string }> = {
  discount_50_3m: {
    icon: Gift,
    title: 'Quédate con un 50 % de descuento',
    text: 'Te dejamos tus próximos 3 meses a mitad de precio. Sin compromiso: puedes cancelar cuando quieras.',
    cta: 'Sí, quiero el 50 %',
  },
  pause_1m: {
    icon: PauseCircle,
    title: 'Pausa el pago un mes',
    text: 'No te cobramos el próximo mes y tu página, citas y clientes se quedan tal cual. Después sigue como siempre.',
    cta: 'Pausar 1 mes',
  },
  setup_help: {
    icon: LifeBuoy,
    title: 'Te lo dejamos configurado',
    text: 'Te escribimos y en 10 minutos dejamos listos tus servicios, horarios y equipo, y te enseñamos a sacarle partido. Gratis.',
    cta: 'Sí, ayudadme',
  },
}

export function CancelFlow({ periodEnd }: { periodEnd: string | null }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<'reason' | 'offer' | 'done'>('reason')
  const [reason, setReason] = useState<CancelReason | null>(null)
  const [comment, setComment] = useState('')
  const [offer, setOffer] = useState<RetentionOffer | null>(null)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const close = () => {
    setOpen(false)
    if (step === 'done') router.refresh()
    setTimeout(() => { setStep('reason'); setReason(null); setComment(''); setOffer(null); setResult(null) }, 200)
  }

  const next = () => startTransition(async () => {
    if (!reason) return
    setOffer(await getRetentionOffer(reason))
    setStep('offer')
  })

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) => startTransition(async () => {
    const r = await fn()
    setResult(r)
    if (r.ok) setStep('done')
  })

  const commentPlaceholder = reason === 'missing_features'
    ? '¿Qué te falta? Lo leemos todo y lo tenemos en cuenta.'
    : reason === 'switched' ? '¿A cuál te cambias y por qué?' : 'Cuéntanos un poco más (opcional)'

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-medium text-zinc-500 underline hover:text-red-600">
        Cancelar suscripción
      </button>

      <Modal open={open} onClose={close} title={step === 'done' ? undefined : step === 'reason' ? '¿Por qué te vas?' : 'Antes de irte…'} size="md">
        {step === 'reason' && (
          <div className="space-y-4">
            <p className="text-sm text-zinc-500">Tu respuesta nos ayuda a mejorar Tiqo.</p>
            <div className="space-y-1.5" role="radiogroup">
              {CANCEL_REASONS.map((r) => (
                <label
                  key={r.id}
                  className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors', reason === r.id ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 hover:bg-zinc-50')}
                >
                  <input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} className="accent-zinc-900" />
                  <span className="text-zinc-800">{r.label}</span>
                </label>
              ))}
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder={commentPlaceholder}
              className="w-full resize-none rounded-xl border border-zinc-200 px-3 py-2.5 text-sm focus:border-zinc-400 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={close}>Volver</Button>
              <Button type="button" onClick={next} disabled={!reason} loading={pending}>Continuar</Button>
            </div>
          </div>
        )}

        {step === 'offer' && (
          <div className="space-y-4">
            {offer ? (() => {
              const o = OFFERS[offer]
              return (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-zinc-900"><o.icon className="h-5 w-5" /></span>
                  <p className="mt-3 font-semibold text-zinc-900">{o.title}</p>
                  <p className="mt-1 text-sm text-zinc-700">{o.text}</p>
                  <Button type="button" className="mt-4 w-full" loading={pending} onClick={() => run(() => acceptRetentionOffer(reason!, comment))}>
                    {o.cta}
                  </Button>
                </div>
              )
            })() : (
              <p className="text-sm text-zinc-600">
                Sentimos que te vayas. Si cancelas, tu plan seguirá activo
                {periodEnd ? <> hasta el <b>{new Date(periodEnd).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</b></> : ' hasta el final del periodo pagado'}.
                Después tu página dejará de aceptar reservas online, pero no borramos nada.
              </p>
            )}
            {result && !result.ok && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{result.message}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Button type="button" variant="ghost" onClick={close}>Me quedo</Button>
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => confirmCancellation(reason!, comment))}
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                {offer ? 'No, cancelar igualmente' : 'Cancelar suscripción'}
              </button>
            </div>
          </div>
        )}

        {step === 'done' && result && (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
            <p className="mt-3 font-semibold text-zinc-900">{result.message}</p>
            <Button type="button" className="mt-5" onClick={close}>Cerrar</Button>
          </div>
        )}
      </Modal>
    </>
  )
}

/** Shown while a cancellation is scheduled. */
export function ResumeSubscription() {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => {
          const r = await resumeSubscription()
          setMessage(r.message)
          if (r.ok) router.refresh()
        })}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-60"
      >
        <RotateCcw className="h-4 w-4" /> Seguir con Tiqo
      </button>
      {message && <p className="text-xs text-zinc-600">{message}</p>}
    </div>
  )
}
