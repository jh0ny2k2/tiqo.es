import type { Metadata } from 'next'
import { LegalPage, Section } from '@/components/legal/legal-page'
import { LEGAL } from '@/lib/legal'
import { CookieSettingsButton } from '@/components/analytics-consent'

const GA_ENABLED = Boolean(process.env.NEXT_PUBLIC_GA_ID)

const ANALYTICS_COOKIES = [
  { name: '_ga', owner: 'Google (Analytics)', purpose: 'Distinguir visitantes de forma anónima para contar visitas.', duration: '2 años' },
  { name: '_ga_<ID>', owner: 'Google (Analytics)', purpose: 'Mantener el estado de la visita para las estadísticas.', duration: '2 años' },
]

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
          {LEGAL.brand} utiliza <strong className="text-zinc-900">cookies técnicas</strong>, imprescindibles para que el
          servicio funcione (iniciar sesión, mantenerla y recordar preferencias básicas).{' '}
          {GA_ENABLED
            ? 'Solo si lo aceptas, usamos además cookies de analítica para medir las visitas. No usamos cookies de publicidad.'
            : 'No usamos cookies de analítica, publicidad ni seguimiento.'}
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

      {GA_ENABLED && (
        <Section title="Cookies de analítica (solo con tu permiso)">
          <p>
            Si pulsas “Aceptar” en el aviso de cookies, cargamos Google Analytics para saber cuánta gente visita la web y qué
            páginas usa, de forma agregada. Lo presta Google Ireland Limited y puede implicar transferencias de datos a EE. UU.
            amparadas en el Marco de Privacidad de Datos UE-EE. UU. Si pulsas “Rechazar”, no se carga.
          </p>
          <div className="overflow-x-auto rounded-xl border border-zinc-100">
            <table className="w-full min-w-[560px] text-left text-sm">
              <tbody className="divide-y divide-zinc-100">
                {ANALYTICS_COOKIES.map((c) => (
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
          <CookieSettingsButton />
        </Section>
      )}

      <Section title="Mapas de Google (solo si los abres)">
        <p>
          En la página de cada negocio, el mapa no se carga hasta que pulsas “Ver mapa”. En ese momento Google Maps (Google
          Ireland Limited) puede instalar sus propias cookies para mostrarlo. Si no pulsas el botón, no se carga nada de Google.
          El botón “Cómo llegar” solo abre Google Maps en otra pestaña.
        </p>
      </Section>

      <Section title="2. Base legal">
        <p>
          Las cookies técnicas están exceptuadas del deber de consentimiento según el artículo 22.2 de la LSSI-CE, porque son
          estrictamente necesarias para prestar el servicio que solicitas.
          {GA_ENABLED
            ? ' Las de analítica solo se instalan si das tu consentimiento, que puedes retirar en cualquier momento.'
            : ' Por eso no mostramos un aviso para aceptarlas.'}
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
