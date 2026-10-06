import { Monitor, ExternalLink, RefreshCw, Power, Tablet, Eye, ShieldCheck } from 'lucide-react'
import { requireOwner } from '@/lib/business'
import { getScreenToken, screenUrl } from '@/lib/screen'
import { CopyButton } from '@/components/copy-button'
import { enableOrRotateScreen, turnOffScreen } from './actions'

export default async function ScreenSettingsPage() {
  const { businessId } = await requireOwner()
  const token = await getScreenToken(businessId)
  const url = token ? screenUrl(token) : null

  return (
    <div className="max-w-3xl space-y-5 pb-24 lg:pb-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Pantalla del local</h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Pon una tablet o un televisor en el mostrador con las citas de hoy: quién está ahora con cada profesional y quién va después.
        </p>
      </div>

      <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
        {url ? (
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Activada
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-zinc-200 p-1.5 pl-3">
              <span className="min-w-0 flex-1 truncate font-mono text-sm text-zinc-700">{url.replace(/^https?:\/\//, '')}</span>
              <CopyButton text={url} />
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700">
                <ExternalLink className="h-4 w-4" /> Abrir pantalla
              </a>
              <form action={enableOrRotateScreen}>
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
                  <RefreshCw className="h-4 w-4" /> Cambiar enlace
                </button>
              </form>
              <form action={turnOffScreen}>
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50">
                  <Power className="h-4 w-4" /> Desactivar
                </button>
              </form>
            </div>
            <p className="text-xs text-zinc-500">“Cambiar enlace” crea uno nuevo y el anterior deja de funcionar (por ejemplo, si cambias de tablet).</p>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600"><Monitor className="h-5 w-5" /></span>
              <p className="text-sm text-zinc-600">Crea el enlace privado de tu pantalla y ábrelo en la tablet.</p>
            </div>
            <form action={enableOrRotateScreen}>
              <button type="submit" className="whitespace-nowrap rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700">
                Activar pantalla
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Tablet, title: 'Ábrelo en la tablet', text: 'Copia el enlace, ábrelo en el navegador de la tablet y pulsa el botón de pantalla completa. Se mantiene encendida y se actualiza sola.' },
          { icon: Eye, title: 'Discreto para tus clientes', text: 'Solo muestra el nombre y la inicial del apellido y el servicio. Nada de teléfonos ni precios.' },
          { icon: ShieldCheck, title: 'Sin tu contraseña', text: 'La tablet no entra en tu panel: solo ve esta pantalla. Si la pierdes, pulsa “Cambiar enlace” y deja de funcionar.' },
        ].map((s) => (
          <div key={s.title} className="rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
            <s.icon className="h-5 w-5 text-zinc-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900">{s.title}</p>
            <p className="mt-0.5 text-sm text-zinc-500">{s.text}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
