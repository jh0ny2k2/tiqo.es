import type { Metadata } from 'next'
import { LegalPage, Section } from '@/components/legal/legal-page'
import { LEGAL } from '@/lib/legal'

export const metadata: Metadata = { title: 'Política de cookies' }

const COOKIES = [
  {
    name: 'sb-…-auth-token',
    owner: `${LEGAL.brand} (Supabase)`,
    purpose: 'Mantener tu sesión iniciada de forma segura.',
    duration: 'Hasta que cierras sesión o caduca la sesión',
  },
  {
    name: 'tiqo_business',
    owner: LEGAL.brand,
    purpose: 'Recordar qué local estás gestionando si tienes varios (solo negocios).',
    duration: '1 año',
  },
]

export default function CookiesPage() {
  return (
    <LegalPage
      title="Política de cookies"
      intro="Una cookie es un pequeño archivo que un sitio web guarda en tu navegador. Aquí te explicamos cuáles usamos y para qué."
    >
      <Section title="1. Qué cookies usamos">
        <p>
          {LEGAL.brand} solo utiliza <strong className="text-zinc-900">cookies técnicas</strong>, imprescindibles para que el
          servicio funcione (iniciar sesión, mantenerla y recordar preferencias básicas). No usamos cookies de analítica,
          publicidad ni seguimiento.
        </p>
        <div className="overflow-x-auto rounded-xl border border-zinc-100">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Cookie</th>
                <th className="px-4 py-3 font-semibold">Titular</th>
                <th className="px-4 py-3 font-semibold">Finalidad</th>
                <th className="px-4 py-3 font-semibold">Duración</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {COOKIES.map((c) => (
                <tr key={c.name}>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-900">{c.name}</td>
                  <td className="px-4 py-3">{c.owner}</td>
                  <td className="px-4 py-3">{c.purpose}</td>
                  <td className="px-4 py-3">{c.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="2. Base legal">
        <p>
          Estas cookies están exceptuadas del deber de consentimiento según el artículo 22.2 de la LSSI-CE, porque son
          estrictamente necesarias para prestar el servicio que solicitas. Por eso no mostramos un aviso para aceptarlas.
        </p>
      </Section>

      <Section title="3. Pagos">
        <p>
          Cuando pagas una suscripción o una señal, se te redirige a la página de pago de Stripe, que puede usar sus propias
          cookies para procesar el pago y prevenir el fraude. Esas cookies se rigen por la política de cookies de Stripe.
        </p>
      </Section>

      <Section title="4. Cómo desactivarlas">
        <p>
          Puedes borrar o bloquear las cookies desde la configuración de tu navegador. Si bloqueas las cookies técnicas,
          no podrás iniciar sesión ni usar las zonas privadas del servicio.
        </p>
      </Section>

      <Section title="5. Cambios">
        <p>
          Si en el futuro incorporamos cookies que requieran tu consentimiento (por ejemplo, de analítica), actualizaremos
          esta política y te pediremos permiso antes de usarlas.
        </p>
      </Section>
    </LegalPage>
  )
}
