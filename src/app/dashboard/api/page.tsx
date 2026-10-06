import { createClient } from '@/lib/supabase/server'
import { requireOwner } from '@/lib/business'
import { hasFeature } from '@/lib/plans'
import { appUrl } from '@/lib/stripe'
import { UpgradeCard } from '@/components/dashboard/upgrade-card'
import { ApiKeysManager } from '@/components/dashboard/api-keys-manager'
import { API_LIMITS } from '@/lib/api-keys'

interface KeyRow {
  id: string
  name: string
  key_prefix: string
  last_used_at: string | null
  revoked_at: string | null
  created_at: string
}

const ENDPOINTS = [
  { method: 'GET',   path: '/api/v1/services',          desc: 'Lista tus servicios' },
  { method: 'GET',   path: '/api/v1/employees',         desc: 'Lista tus profesionales y qué servicios hacen' },
  { method: 'GET',   path: '/api/v1/appointments',      desc: 'Citas. Filtros: from, to (ISO 8601), status, limit' },
  { method: 'POST',  path: '/api/v1/appointments',      desc: 'Crea una cita: service_id, employee_id, start_time, customer{name,email,phone}' },
  { method: 'GET',   path: '/api/v1/appointments/{id}', desc: 'Detalle de una cita' },
  { method: 'PATCH', path: '/api/v1/appointments/{id}', desc: 'Cambia status (confirmed, completed, cancelled, no_show) o notes' },
]

export default async function ApiPage() {
  const { businessId, plan } = await requireOwner()

  const header = (
    <div>
      <h1 className="text-2xl font-bold text-zinc-900">API</h1>
      <p className="mt-0.5 text-sm text-zinc-500">Conecta Tiqo con tu web, tu CRM o herramientas como Zapier y Make</p>
    </div>
  )

  if (!hasFeature(plan.plan, 'api_access')) {
    return (
      <div className="space-y-5 pb-24 lg:pb-6">
        {header}
        <UpgradeCard
          feature="api_access"
          title="Integra tus reservas con otras herramientas"
          description="Lee y crea citas desde tu propia web, sincroniza clientes con tu CRM o automatiza avisos con Zapier."
        />
      </div>
    )
  }

  const supabase = await createClient()
  const { data } = await supabase
    .from('api_keys')
    .select('id, name, key_prefix, last_used_at, revoked_at, created_at')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  const keys = (data ?? []) as KeyRow[]
  const base = appUrl()

  return (
    <div className="space-y-5 pb-24 lg:pb-6 max-w-3xl">
      {header}

      <ApiKeysManager keys={keys} />

      {/* Docs */}
      <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
        <p className="font-semibold text-zinc-900">Referencia rápida</p>
        <p className="mt-1 text-sm text-zinc-500">
          Envía la clave en la cabecera <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">Authorization: Bearer tq_live_…</code>.
          Las respuestas son JSON con la forma <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">{'{ data }'}</code> o <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">{'{ error }'}</code>.
          Los precios van en céntimos.
        </p>
        <p className="mt-2 text-sm text-zinc-500">
          <span className="font-medium text-zinc-700">Límites:</span> {API_LIMITS.perMinute} peticiones por minuto y{' '}
          {API_LIMITS.perHour.toLocaleString('es-ES')} por hora por clave. Si te pasas recibirás un{' '}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">429</code> con la cabecera{' '}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">Retry-After</code> (segundos que esperar). Cada respuesta
          incluye <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">RateLimit-Remaining</code> con las que te quedan.
        </p>

        <div className="mt-4 divide-y divide-zinc-50 rounded-xl border border-zinc-100">
          {ENDPOINTS.map((e) => (
            <div key={e.method + e.path} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
              <span className={`w-14 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[10px] font-bold ${
                e.method === 'GET' ? 'bg-emerald-50 text-emerald-700' : e.method === 'POST' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'
              }`}>{e.method}</span>
              <code className="shrink-0 text-xs font-medium text-zinc-900">{e.path}</code>
              <span className="text-xs text-zinc-500">{e.desc}</span>
            </div>
          ))}
        </div>

        <p className="mt-5 mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Ejemplo</p>
        <div className="overflow-x-auto rounded-xl bg-zinc-950 p-4">
          <pre className="text-xs leading-relaxed text-zinc-300">{`curl -X POST ${base}/api/v1/appointments \\
  -H "Authorization: Bearer tq_live_…" \\
  -H "Content-Type: application/json" \\
  -d '{
    "service_id": "…",
    "employee_id": "…",
    "start_time": "2026-10-10T10:00:00+02:00",
    "customer": { "name": "Ana López", "email": "ana@email.com", "phone": "600123123" }
  }'`}</pre>
        </div>
      </div>
    </div>
  )
}
