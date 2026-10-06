import { Gift, UserPlus, BadgeCheck, Clock } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { requireOwner } from '@/lib/business'
import { appUrl } from '@/lib/stripe'
import { formatDate } from '@/lib/utils'
import { ReferralShare } from '@/components/dashboard/referral-share'

interface Referral {
  id: string
  status: 'signed_up' | 'rewarded'
  reward: string | null
  created_at: string
  businesses: { name: string } | null
}

const STEPS = [
  { icon: UserPlus, title: 'Comparte tu enlace', text: 'Con otras barberías, peluquerías o centros de estética que conozcas.' },
  { icon: Gift, title: 'Ellos ganan 1 mes', text: 'Al registrarse con tu enlace tienen 2 meses de prueba gratis en vez de 1.' },
  { icon: BadgeCheck, title: 'Tú ganas 1 mes', text: 'Cuando empiezan a pagar, te regalamos un mes: se descuenta de tu próxima factura.' },
]

export default async function InvitePage() {
  const { business } = await requireOwner()
  const supabase = await createClient()

  const [{ data: code }, { data: refs }] = await Promise.all([
    supabase.rpc('get_my_referral_code'),
    supabase.from('referrals').select('id, status, reward, created_at, businesses(name)').order('created_at', { ascending: false }),
  ])
  const referrals = (refs ?? []) as unknown as Referral[]
  const earned = referrals.filter((r) => r.status === 'rewarded').length
  const url = code ? `${appUrl()}/r/${code}` : null

  return (
    <div className="max-w-3xl space-y-5 pb-24 lg:pb-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Invita y gana</h1>
        <p className="mt-0.5 text-sm text-zinc-500">Trae a otro negocio a Tiqo y tenéis los dos un mes gratis.</p>
      </div>

      <div className="rounded-2xl bg-zinc-900 p-6 text-white">
        <p className="flex items-center gap-2 text-sm font-semibold text-amber-400"><Gift className="h-4 w-4" /> Tu enlace de invitación</p>
        <p className="mt-1 text-sm text-zinc-400">Cada negocio que se una y empiece a pagar te da un mes gratis. Sin límite.</p>
        <div className="mt-4">
          {url ? <ReferralShare url={url} businessName={business.name} /> : <p className="text-sm text-zinc-400">No hemos podido generar tu enlace. Recarga la página.</p>}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.title} className="rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><s.icon className="h-4 w-4" /></span>
            <p className="mt-3 text-sm font-semibold text-zinc-900">{i + 1}. {s.title}</p>
            <p className="mt-0.5 text-sm text-zinc-500">{s.text}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-zinc-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-zinc-50 px-5 py-4">
          <p className="font-semibold text-zinc-900">Tus invitados</p>
          <p className="text-sm text-zinc-500">
            <span className="font-semibold text-zinc-900">{earned}</span> {earned === 1 ? 'mes ganado' : 'meses ganados'}
          </p>
        </div>
        {referrals.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-zinc-500">Aún no se ha unido nadie con tu enlace. ¡Pásaselo a algún compañero!</p>
        ) : (
          <ul className="divide-y divide-zinc-50">
            {referrals.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-zinc-900">{r.businesses?.name ?? 'Negocio'}</p>
                  <p className="text-xs text-zinc-500">Se unió el {formatDate(r.created_at, "d 'de' MMMM")}</p>
                </div>
                {r.status === 'rewarded' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    <BadgeCheck className="h-3.5 w-3.5" /> Mes ganado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-600">
                    <Clock className="h-3.5 w-3.5" /> En prueba
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
