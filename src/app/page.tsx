import Link from 'next/link'
import type { Metadata } from 'next'
import {
  Scissors, Calendar, Users, Bell, BarChart3, Check, ChevronDown, Shield, Smartphone,
  CreditCard, MapPin, KeyRound, Palette, Globe, MessageCircle, RotateCcw, Mail,
  ArrowRight, Minus, Clock, Sparkles, Menu,
} from 'lucide-react'
import { PLANS, formatPlanPrice, hasFeature, type Feature, type PlanId } from '@/lib/plans'
import { LEGAL, LEGAL_LINKS } from '@/lib/legal'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

const PLAN_ORDER: PlanId[] = ['free', 'pro', 'business']

const NAV = [
  { href: '#funciones', label: 'Funciones' },
  { href: '#como-funciona', label: 'Cómo funciona' },
  { href: '#precios', label: 'Precios' },
  { href: '#faq', label: 'Preguntas' },
  { href: '/contacto', label: 'Contacto' },
]

const HIGHLIGHTS = [
  {
    icon: Globe,
    title: 'Tu página de reservas',
    text: 'Una página con tu logo, portada, servicios, equipo y horarios. Compártela en Instagram, Google o WhatsApp y recibe citas las 24 horas.',
  },
  {
    icon: Calendar,
    title: 'Agenda clara, día o semana',
    text: 'Calendario por horas con cada profesional en su color. Crea citas con un clic y cambia su estado en segundos.',
  },
  {
    icon: Shield,
    title: 'Cero dobles reservas',
    text: 'Cada hueco se bloquea en el momento de reservar: dos clientes nunca pueden coger la misma hora con el mismo profesional.',
  },
  {
    icon: Mail,
    title: 'Confirmación automática',
    text: 'El cliente recibe un email con su cita, el botón para añadirla a Google Calendar y la opción de cancelar si lo necesita.',
  },
  {
    icon: RotateCcw,
    title: 'Cancelaciones sin llamadas',
    text: 'Tú decides con cuántas horas se puede cancelar. Si cancela a tiempo, el hueco se libera solo y te llega un aviso.',
  },
  {
    icon: Smartphone,
    title: 'Funciona en el móvil',
    text: 'Gestiona tu agenda desde el teléfono con la misma comodidad que en el ordenador. Sin instalar nada.',
  },
]

const PREMIUM = [
  { icon: Users, title: 'Tu equipo, con su propio acceso', text: 'Cada profesional entra con su cuenta y ve solo su agenda y sus citas.', plan: 'pro' as PlanId },
  { icon: Bell, title: 'Recordatorios por email', text: 'Un aviso automático el día antes para que nadie se olvide de su cita.', plan: 'pro' as PlanId },
  { icon: BarChart3, title: 'Estadísticas del negocio', text: 'Ingresos, ticket medio, horas punta, servicios y profesionales que más facturan.', plan: 'pro' as PlanId },
  { icon: Palette, title: 'Tu color de marca', text: 'Botones y portada de tu página con los colores de tu barbería.', plan: 'pro' as PlanId },
  { icon: MessageCircle, title: 'WhatsApp y SMS', text: 'Recordatorios donde tus clientes sí los leen.', plan: 'business' as PlanId },
  { icon: CreditCard, title: 'Señal al reservar', text: 'Cobra una parte por adelantado con tarjeta. El dinero va directo a tu cuenta.', plan: 'business' as PlanId },
  { icon: MapPin, title: 'Varios locales', text: 'Hasta 3 locales con una sola cuenta. Cambia entre ellos con un clic.', plan: 'business' as PlanId },
  { icon: KeyRound, title: 'API', text: 'Conecta tus reservas con tu web, tu CRM o Zapier.', plan: 'business' as PlanId },
]

const STEPS = [
  { title: 'Crea tu cuenta', text: 'Regístrate gratis y pon el nombre, dirección y horario de tu negocio.' },
  { title: 'Añade servicios y equipo', text: 'Precios, duración de cada servicio y quién lo hace. Sube tu logo y tu portada.' },
  { title: 'Comparte tu enlace', text: 'Ponlo en tu bio de Instagram o en Google. Las reservas entran solas en tu agenda.' },
]

const COMPARISON: { label: string; values?: [string, string, string]; feature?: Feature }[] = [
  { label: 'Página de reservas online', values: ['✓', '✓', '✓'] },
  { label: 'Calendario día y semana', values: ['✓', '✓', '✓'] },
  { label: 'Email de confirmación y cancelación online', values: ['✓', '✓', '✓'] },
  { label: 'Profesionales', values: ['1', 'Ilimitados', 'Ilimitados'] },
  { label: 'Acceso al panel para tu equipo', feature: 'unlimited_employees' },
  { label: 'Recordatorios por email', feature: 'email_reminders' },
  { label: 'Estadísticas avanzadas', feature: 'advanced_stats' },
  { label: 'Color de marca en tu página', feature: 'branding' },
  { label: 'Soporte prioritario', feature: 'priority_support' },
  { label: 'Recordatorios por WhatsApp y SMS', feature: 'whatsapp_reminders' },
  { label: 'Cobro de señal al reservar', feature: 'deposits' },
  { label: 'Locales', values: ['1', '1', `Hasta ${PLANS.business.maxLocations}`] },
  { label: 'Acceso a la API', feature: 'api_access' },
]

const FAQ = [
  {
    q: '¿Necesito tarjeta para empezar?',
    a: 'No. Tienes 30 días de prueba gratis sin tarjeta. Al terminar eliges un plan; si no eliges ninguno, tu página deja de aceptar reservas pero no borramos nada.',
  },
  {
    q: '¿Hay permanencia o comisiones por reserva?',
    a: 'No. Pagas una cuota mensual fija y puedes cancelar cuando quieras desde el panel. No cobramos comisión por las citas que recibes.',
  },
  {
    q: '¿Mis clientes tienen que descargarse una app?',
    a: 'No. Reservan desde el navegador del móvil o del ordenador en tu página. Solo necesitan crear una cuenta con su email la primera vez.',
  },
  {
    q: '¿Mis empleados pueden ver su agenda?',
    a: 'Sí, desde el plan Pro. Les invitas con su email y cada uno entra con su cuenta para ver y gestionar solo sus citas. Tú sigues viéndolo todo.',
  },
  {
    q: '¿Cómo funciona la señal?',
    a: 'En el plan Business conectas tu cuenta bancaria a través de Stripe y eliges el importe. El cliente paga la señal con tarjeta al reservar y el dinero llega a tu cuenta. Si cancela dentro del plazo que tú marcas, se le devuelve automáticamente.',
  },
  {
    q: '¿Qué pasa si un cliente no se presenta?',
    a: 'Lo marcas como "no presentado" y queda registrado. Los recordatorios ayudan a que pase menos y, con la señal, te quedas con ese importe.',
  },
  {
    q: '¿Sirve para negocios que no son barberías?',
    a: 'Sí. Peluquerías, centros de uñas, estética, spa o cualquier negocio que trabaje con citas y profesionales.',
  },
  {
    q: '¿Dónde se guardan mis datos?',
    a: 'En servidores seguros con acceso cifrado. Cada negocio solo puede ver sus propios datos. Tienes todos los detalles en nuestra política de privacidad.',
  },
]

function PriceTag({ id }: { id: PlanId }) {
  const p = PLANS[id]
  if (id === 'free') return <>Gratis</>
  return (
    <>
      {formatPlanPrice(p.priceCents)}€<span className="text-base font-medium opacity-60"> /mes</span>
    </>
  )
}

function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${dark ? 'bg-white' : 'bg-zinc-900'}`}>
        <Scissors className={`h-4 w-4 ${dark ? 'text-zinc-900' : 'text-white'}`} />
      </span>
      <span className={`text-lg font-bold ${dark ? 'text-white' : 'text-zinc-900'}`}>{LEGAL.brand}</span>
    </span>
  )
}

/* ── Product illustration (pure HTML/CSS) ── */
function HeroMockup() {
  const cols = [
    { day: 'LUN 12', apts: [{ top: 8, h: 18, c: 'bg-blue-100 border-blue-200 text-blue-800', n: 'Corte + barba', t: '09:30' }, { top: 46, h: 15, c: 'bg-violet-100 border-violet-200 text-violet-800', n: 'Corte', t: '12:00' }] },
    { day: 'MAR 13', apts: [{ top: 20, h: 15, c: 'bg-emerald-100 border-emerald-200 text-emerald-800', n: 'Afeitado', t: '10:30' }, { top: 60, h: 18, c: 'bg-blue-100 border-blue-200 text-blue-800', n: 'Degradado', t: '15:00' }] },
    { day: 'MIÉ 14', apts: [{ top: 4, h: 15, c: 'bg-amber-100 border-amber-200 text-amber-800', n: 'Corte niño', t: '09:00' }, { top: 34, h: 18, c: 'bg-violet-100 border-violet-200 text-violet-800', n: 'Corte + barba', t: '11:30' }, { top: 70, h: 15, c: 'bg-emerald-100 border-emerald-200 text-emerald-800', n: 'Barba', t: '17:00' }] },
    { day: 'JUE 15', apts: [{ top: 26, h: 18, c: 'bg-blue-100 border-blue-200 text-blue-800', n: 'Tinte', t: '11:00' }] },
  ]
  return (
    <div className="relative mx-auto mt-16 max-w-5xl" aria-hidden="true">
      <div className="absolute -inset-x-6 -top-6 -bottom-10 -z-10 rounded-[2.5rem] bg-gradient-to-b from-amber-100/50 via-zinc-100/60 to-transparent blur-2xl" />

      {/* Desktop app window */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-2xl shadow-zinc-900/10">
        <div className="flex h-9 items-center gap-1.5 border-b border-zinc-100 bg-zinc-50 px-4">
          <span className="h-2.5 w-2.5 rounded-full bg-red-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
          <span className="ml-4 hidden rounded-md bg-white px-3 py-0.5 text-[11px] text-zinc-500 ring-1 ring-zinc-200 sm:block">
            tiqo.es/dashboard/calendar
          </span>
        </div>
        <div className="flex">
          {/* Sidebar */}
          <div className="hidden w-44 shrink-0 flex-col gap-1 bg-zinc-950 p-3 md:flex">
            <div className="mb-3 flex items-center gap-2 px-1">
              <span className="h-7 w-7 rounded-lg bg-white/10" />
              <span className="h-2.5 w-20 rounded bg-white/30" />
            </div>
            {['Inicio', 'Calendario', 'Citas', 'Estadísticas', 'Servicios', 'Empleados', 'Clientes'].map((l, i) => (
              <div key={l} className={`rounded-md px-2 py-1.5 text-[11px] ${i === 1 ? 'bg-white/10 text-white' : 'text-white/45'}`}>{l}</div>
            ))}
          </div>
          {/* Calendar */}
          <div className="min-w-0 flex-1 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-900">12 – 18 de mayo</span>
              <span className="rounded-md bg-zinc-900 px-2 py-1 text-[10px] font-semibold text-white">+ Nueva cita</span>
            </div>
            <div className="grid grid-cols-[32px_repeat(4,1fr)] gap-x-1.5 text-left sm:grid-cols-[36px_repeat(4,1fr)]">
              <div />
              {cols.map((c) => (
                <div key={c.day} className="pb-2 text-center text-[10px] font-semibold text-zinc-500">{c.day}</div>
              ))}
              <div className="relative h-56">
                {['09', '11', '13', '15', '17'].map((h, i) => (
                  <span key={h} className="absolute right-1 text-[9px] text-zinc-300" style={{ top: `${i * 22}%` }}>{h}:00</span>
                ))}
              </div>
              {cols.map((c) => (
                <div key={c.day} className="relative h-56 rounded-lg bg-zinc-50/80">
                  {c.apts.map((a) => (
                    <div
                      key={a.t}
                      className={`absolute inset-x-1 overflow-hidden rounded-md border px-1.5 py-1 ${a.c}`}
                      style={{ top: `${a.top}%`, height: `${a.h}%` }}
                    >
                      <p className="truncate text-[10px] font-bold leading-tight">{a.n}</p>
                      <p className="text-[9px] opacity-70">{a.t}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Phone booking */}
      <div className="absolute -bottom-10 -right-2 hidden w-52 rounded-[2rem] border-[6px] border-zinc-900 bg-white p-3 shadow-2xl sm:block lg:-right-10">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-zinc-200" />
        <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Elige hora</p>
        <p className="text-sm font-bold text-zinc-900">Martes 13</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {['09:00', '09:30', '11:00', '11:30', '12:00', '16:30'].map((t, i) => (
            <span
              key={t}
              className={`rounded-lg py-1.5 text-center text-[10px] font-semibold ${i === 3 ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700'}`}
            >
              {t}
            </span>
          ))}
        </div>
        <div className="mt-3 rounded-xl bg-emerald-50 p-2 text-[10px] text-emerald-700">
          <p className="font-bold">Corte + barba · 22 €</p>
          <p>con Álex · 45 min</p>
        </div>
        <div className="mt-2 rounded-xl bg-zinc-900 py-2 text-center text-[11px] font-semibold text-white">Confirmar reserva</div>
      </div>
    </div>
  )
}

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-white text-zinc-900">
      {/* ── Nav ── */}
      <nav className="sticky top-0 z-40 border-b border-zinc-100/80 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" aria-label="Inicio"><Logo /></Link>

          <div className="hidden items-center gap-7 md:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="text-sm text-zinc-600 transition-colors hover:text-zinc-900">{n.label}</a>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Link href="/auth/login" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:text-zinc-900 sm:block">
              Iniciar sesión
            </Link>
            <Link href="/auth/register" className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-700">
              Prueba gratis
            </Link>
            <details className="group relative md:hidden">
              <summary aria-label="Menú" className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 [&::-webkit-details-marker]:hidden">
                <Menu className="h-5 w-5" />
              </summary>
              <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl border border-zinc-100 bg-white p-2 shadow-xl">
                {NAV.map((n) => (
                  <a key={n.href} href={n.href} className="block rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50">{n.label}</a>
                ))}
                <Link href="/auth/login" className="mt-1 block rounded-lg border-t border-zinc-100 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50">
                  Iniciar sesión
                </Link>
              </div>
            </details>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden px-4 pb-28 pt-16 sm:pt-24">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 opacity-[0.35] [background-image:linear-gradient(to_right,#e4e4e7_1px,transparent_1px),linear-gradient(to_bottom,#e4e4e7_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]"
        />
        <div className="mx-auto max-w-3xl text-center">
          <a href="#precios" className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm hover:border-zinc-300">
            <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            30 días gratis · sin tarjeta<span className="hidden sm:inline"> · sin comisiones por reserva</span>
            <ArrowRight className="h-3 w-3" />
          </a>
          <h1 className="mt-6 text-[2.6rem] font-black leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
            La agenda de tu barbería,{' '}
            <span className="bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">llena y en orden.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-zinc-500">
            Tus clientes reservan online a cualquier hora. Tú ves tu día de un vistazo, recibes avisos y te olvidas del teléfono.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/auth/register"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-zinc-900/20 transition-all hover:bg-zinc-700 sm:w-auto"
            >
              Empieza gratis
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#funciones"
              className="inline-flex w-full items-center justify-center rounded-xl border border-zinc-200 bg-white px-6 py-3.5 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 sm:w-auto"
            >
              Ver todo lo que incluye
            </a>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-zinc-500">
            {['Listo en unos minutos', 'Sin permanencia', 'Funciona en móvil y ordenador'].map((t) => (
              <span key={t} className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-500" />{t}</span>
            ))}
          </div>
        </div>

        <HeroMockup />
      </section>

      {/* ── For who ── */}
      <section className="border-y border-zinc-100 bg-zinc-50/60 px-4 py-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-zinc-500">
          <span className="font-medium text-zinc-500">Pensado para</span>
          {['Barberías', 'Peluquerías', 'Centros de uñas', 'Estética', 'Spa y masajes'].map((c) => (
            <span key={c} className="font-semibold text-zinc-700">{c}</span>
          ))}
        </div>
      </section>

      {/* ── Core features ── */}
      <section id="funciones" className="scroll-mt-20 px-4 py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-amber-700">Todo incluido desde el primer día</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Lo que necesitas para no perder ni una cita</h2>
            <p className="mt-4 text-zinc-500">Sin hojas de papel, sin WhatsApps a deshoras y sin huecos vacíos por olvidos.</p>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {HIGHLIGHTS.map((f) => (
              <div key={f.title} className="group rounded-2xl border border-zinc-100 bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-zinc-200 hover:shadow-lg hover:shadow-zinc-900/5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-white">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-500">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Two sides ── */}
      <section className="px-4 pb-24">
        <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-2">
          <div className="rounded-3xl bg-zinc-950 p-8 text-white sm:p-10">
            <p className="text-sm font-semibold text-amber-400">Para ti</p>
            <h3 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Tu negocio, controlado desde el móvil</h3>
            <ul className="mt-6 space-y-3 text-sm text-zinc-300">
              {[
                'Calendario por día o por semana, con cada profesional en su color',
                'Confirma, completa o marca "no presentado" en un toque',
                'Citas de hoy e ingresos de la semana nada más entrar',
                'Lista de clientes con sus visitas y su última cita',
                'Horarios por día y política de cancelación a tu medida',
              ].map((t) => (
                <li key={t} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />{t}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border border-zinc-100 bg-gradient-to-br from-amber-50 to-white p-8 sm:p-10">
            <p className="text-sm font-semibold text-amber-700">Para tus clientes</p>
            <h3 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Reservar contigo, en menos de un minuto</h3>
            <ul className="mt-6 space-y-3 text-sm text-zinc-600">
              {[
                'Eligen servicio, profesional, día y hora, solo entre huecos libres de verdad',
                'Reciben la confirmación por email y la añaden a su calendario',
                'Ven todas sus citas en un solo sitio',
                'Cancelan ellos mismos si no pueden venir, dentro de tu plazo',
                'Descubren tu negocio en el buscador de Tiqo',
              ].map((t) => (
                <li key={t} className="flex gap-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── Premium ── */}
      <section className="bg-zinc-50 px-4 py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-amber-700">Cuando tu negocio crece</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Herramientas para ir un paso más allá</h2>
            <p className="mt-4 text-zinc-500">Activa lo que necesites cuando lo necesites, cambiando de plan desde el panel.</p>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PREMIUM.map((f) => (
              <div key={f.title} className="relative rounded-2xl border border-zinc-100 bg-white p-6">
                <span className={`absolute right-4 top-4 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  f.plan === 'business' ? 'bg-zinc-900 text-white' : 'bg-amber-100 text-amber-800'
                }`}>
                  {PLANS[f.plan].name}
                </span>
                <f.icon className="h-6 w-6 text-zinc-900" />
                <h3 className="mt-4 font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="como-funciona" className="scroll-mt-20 px-4 py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-amber-700">Empieza hoy</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Funcionando en 3 pasos</h2>
          </div>
          <div className="relative mt-14 grid gap-10 sm:grid-cols-3 sm:gap-6">
            <div aria-hidden className="absolute left-[16%] right-[16%] top-6 hidden h-px bg-gradient-to-r from-transparent via-zinc-200 to-transparent sm:block" />
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-lg font-black text-white ring-8 ring-white">
                  {i + 1}
                </div>
                <h3 className="mt-5 font-bold">{s.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-zinc-500">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="precios" className="scroll-mt-20 bg-zinc-50 px-4 py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-amber-700">Precios</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Un precio claro. Sin sorpresas.</h2>
            <p className="mt-4 text-zinc-500">Empieza con 30 días gratis. Sin permanencia ni comisiones por reserva.</p>
          </div>

          <div className="mt-14 grid gap-5 lg:grid-cols-3">
            {PLAN_ORDER.map((id) => {
              const p = PLANS[id]
              const featured = id === 'pro'
              return (
                <div
                  key={id}
                  className={`relative flex flex-col rounded-3xl p-7 ${
                    featured ? 'bg-zinc-950 text-white shadow-2xl shadow-zinc-900/20 lg:-my-3 lg:py-10' : 'border border-zinc-200 bg-white'
                  }`}
                >
                  {featured && (
                    <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-zinc-900">
                      <Sparkles className="h-3 w-3" /> El más elegido
                    </span>
                  )}
                  <p className="text-lg font-bold">{p.name}</p>
                  <p className={`text-sm ${featured ? 'text-zinc-500' : 'text-zinc-500'}`}>{p.tagline}</p>
                  <p className="mt-6 text-5xl font-black tracking-tight"><PriceTag id={id} /></p>
                  <p className={`mt-1 text-xs ${featured ? 'text-zinc-500' : 'text-zinc-500'}`}>
                    {id === 'free' ? 'Durante 30 días' : 'Se renueva cada mes · cancela cuando quieras'}
                  </p>
                  <ul className="mt-7 flex-1 space-y-3">
                    {p.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2.5 text-sm">
                        <Check className={`mt-0.5 h-4 w-4 shrink-0 ${featured ? 'text-amber-400' : 'text-emerald-500'}`} />
                        <span className={featured ? 'text-zinc-300' : 'text-zinc-600'}>{h}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/auth/register"
                    className={`mt-8 block rounded-xl py-3 text-center text-sm font-semibold transition-colors ${
                      featured ? 'bg-white text-zinc-900 hover:bg-zinc-100' : 'bg-zinc-900 text-white hover:bg-zinc-700'
                    }`}
                  >
                    {id === 'free' ? 'Empezar prueba gratis' : `Probar gratis y elegir ${p.name}`}
                  </Link>
                </div>
              )
            })}
          </div>

          {/* Comparison */}
          <div className="mt-16">
            <h3 className="text-center text-lg font-bold">Compara los planes</h3>
            <div className="mt-6 overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 text-left">
                    <th className="px-5 py-4 font-medium text-zinc-500">Función</th>
                    {PLAN_ORDER.map((id) => (
                      <th key={id} className={`px-4 py-4 text-center font-bold ${id === 'pro' ? 'text-amber-700' : ''}`}>{PLANS[id].name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-50">
                  {COMPARISON.map((row) => (
                    <tr key={row.label}>
                      <td className="px-5 py-3 text-zinc-700">{row.label}</td>
                      {PLAN_ORDER.map((id, i) => {
                        const v = row.feature ? (hasFeature(id, row.feature) ? '✓' : '') : row.values![i]
                        return (
                          <td key={id} className="px-4 py-3 text-center">
                            {v === '✓' ? <Check className="mx-auto h-4 w-4 text-emerald-500" />
                              : v === '' ? <Minus className="mx-auto h-4 w-4 text-zinc-300" />
                              : <span className="font-medium text-zinc-700">{v}</span>}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="scroll-mt-20 px-4 py-24">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className="text-sm font-semibold text-amber-700">Preguntas frecuentes</p>
            <h2 className="mt-2 text-3xl font-black tracking-tight">¿Tienes dudas?</h2>
            <p className="mt-4 text-zinc-500">
              Tienes tutoriales paso a paso en el{' '}
              <Link href="/ayuda" className="font-medium text-zinc-900 underline">centro de ayuda</Link>. Si no encuentras la respuesta, escríbenos a{' '}
              <a href={`mailto:${LEGAL.email}`} className="font-medium text-zinc-900 underline">{LEGAL.email}</a>.
            </p>
          </div>
          <div className="space-y-3">
            {FAQ.map((item) => (
              <details key={item.q} className="group rounded-2xl border border-zinc-200 bg-white px-5 py-4 open:shadow-sm">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-zinc-500">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="px-4 pb-24">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-zinc-950 px-6 py-16 text-center text-white sm:px-12">
          <div aria-hidden className="absolute -top-24 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-amber-500/20 blur-3xl" />
          <Clock className="relative mx-auto h-8 w-8 text-amber-400" />
          <h2 className="relative mt-5 text-3xl font-black tracking-tight sm:text-4xl">Tu próxima reserva puede entrar esta noche.</h2>
          <p className="relative mx-auto mt-4 max-w-lg text-zinc-500">
            Crea tu cuenta, añade tus servicios y comparte tu enlace. 30 días gratis, sin tarjeta.
          </p>
          <Link
            href="/auth/register"
            className="relative mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-100"
          >
            Crear mi cuenta gratis <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-zinc-100 px-4 py-14">
        <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-zinc-500">
              Reservas online y gestión de agenda para barberías, peluquerías y negocios con cita.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Producto</p>
            <ul className="mt-3 space-y-2 text-sm text-zinc-500">
              {NAV.map((n) => <li key={n.href}><a href={n.href} className="hover:text-zinc-900">{n.label}</a></li>)}
              <li><Link href="/ayuda" className="hover:text-zinc-900">Centro de ayuda</Link></li>
              <li><Link href="/auth/login" className="hover:text-zinc-900">Iniciar sesión</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">Legal</p>
            <ul className="mt-3 space-y-2 text-sm text-zinc-500">
              {LEGAL_LINKS.map((l) => <li key={l.href}><Link href={l.href} className="hover:text-zinc-900">{l.label}</Link></li>)}
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-zinc-100 pt-6 text-xs text-zinc-500 sm:flex-row">
          <p>© {LEGAL.brand}. Todos los derechos reservados.</p>
          <a href={`mailto:${LEGAL.email}`} className="hover:text-zinc-700">{LEGAL.email}</a>
        </div>
      </footer>
    </div>
  )
}
