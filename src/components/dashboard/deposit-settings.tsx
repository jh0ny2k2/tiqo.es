'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { CreditCard, CheckCircle2, AlertCircle, ExternalLink, Check } from 'lucide-react'
import { connectStripeAccount, openStripeDashboard } from '@/app/dashboard/settings/actions'

interface Props {
  businessId: string
  depositAmount: number
  hasAccount: boolean
  chargesEnabled: boolean
  stripeConfigured: boolean
  notice?: string
}

export function DepositSettings({ businessId, depositAmount, hasAccount, chargesEnabled, stripeConfigured, notice }: Props) {
  const router = useRouter()
  const [amount, setAmount] = useState(depositAmount > 0 ? (depositAmount / 100).toString() : '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    const euros = amount.trim() === '' ? 0 : Number(amount.replace(',', '.'))
    if (!Number.isFinite(euros) || euros < 0 || euros > 500) {
      setError('Introduce un importe entre 0 y 500 €')
      return
    }
    setError(null)
    setSaving(true)
    const { error: updateError } = await createClient()
      .from('businesses')
      .update({ deposit_amount: Math.round(euros * 100) })
      .eq('id', businessId)
    setSaving(false)
    if (updateError) {
      setError('No se pudo guardar. Inténtalo de nuevo.')
      return
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
    router.refresh()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pagos y señal</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Stripe Connect status */}
        <div className="flex items-start gap-3 rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
            <CreditCard className="h-4 w-4 text-zinc-700" />
          </div>
          <div className="min-w-0 flex-1">
            {chargesEnabled ? (
              <>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Cuenta de cobros activa
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">Las señales se ingresan directamente en tu cuenta bancaria.</p>
                <form action={openStripeDashboard}>
                  <button type="submit" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-zinc-900 hover:underline">
                    Ver pagos en Stripe <ExternalLink className="h-3 w-3" />
                  </button>
                </form>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-zinc-900">
                  {hasAccount ? 'Termina de configurar tu cuenta de cobros' : 'Conecta tu cuenta de cobros'}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Usamos Stripe para cobrar con tarjeta de forma segura. Tardas unos 5 minutos: datos del negocio y cuenta bancaria.
                </p>
                {stripeConfigured ? (
                  <form action={connectStripeAccount}>
                    <Button type="submit" size="sm" className="mt-3">
                      {hasAccount ? 'Continuar configuración' : 'Conectar con Stripe'}
                    </Button>
                  </form>
                ) : (
                  <p className="mt-2 text-xs font-medium text-amber-600">
                    Los pagos aún no están activados en la plataforma (falta STRIPE_SECRET_KEY).
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        {notice === 'refresh' && (
          <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            El enlace de Stripe caducó. Pulsa de nuevo en el botón para continuar.
          </p>
        )}

        {/* Deposit amount */}
        <div>
          <label htmlFor="deposit" className="text-sm font-medium text-zinc-700">Importe de la señal</label>
          <p className="mb-2 text-xs text-zinc-400">
            Lo paga el cliente al reservar online. Déjalo vacío o en 0 para no pedir señal.
            Si el servicio cuesta menos, se cobra el precio del servicio.
          </p>
          <div className="flex items-center gap-2">
            <div className="relative w-36">
              <input
                id="deposit"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-3 pr-8 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">€</span>
            </div>
            <Button
              type="button"
              onClick={save}
              loading={saving}
              className={saved ? 'bg-emerald-600 hover:bg-emerald-600' : ''}
            >
              {saved ? <><Check className="h-4 w-4 mr-1.5" />Guardado</> : 'Guardar'}
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          {!chargesEnabled && Number(amount) > 0 && (
            <p className="mt-2 text-xs text-amber-600">
              La señal solo se pedirá cuando tu cuenta de cobros esté activa.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
