import Link from 'next/link'
import {
  Rocket, Users, CalendarDays, CreditCard, UserRound, ShoppingBag, ArrowRight, Clock,
} from 'lucide-react'
import { HELP_ARTICLES, HELP_CATEGORIES, type HelpCategory } from '@/lib/help-articles'
import { HelpSearch } from '@/components/help/help-search'

const ICONS: Record<HelpCategory, React.ComponentType<{ className?: string }>> = {
  'primeros-pasos': Rocket,
  'servicios-equipo': Users,
  agenda: CalendarDays,
  negocio: CreditCard,
  empleados: UserRound,
  clientes: ShoppingBag,
}

const POPULAR = ['anadir-servicios', 'anadir-empleados', 'horarios', 'compartir-enlace']

export default function HelpIndexPage() {
  const categoryTitle = Object.fromEntries(HELP_CATEGORIES.map((c) => [c.id, c.title]))
  const searchItems = HELP_ARTICLES.map((a) => ({
    slug: a.slug,
    title: a.title,
    summary: a.summary,
    category: categoryTitle[a.category],
    text: `${a.keywords ?? ''} ${a.steps.map((s) => `${s.title} ${s.text}`).join(' ')} ${(a.tips ?? []).join(' ')}`,
  }))
  const popular = POPULAR.map((slug) => HELP_ARTICLES.find((a) => a.slug === slug)!).filter(Boolean)

  return (
    <>
      <section className="relative overflow-hidden border-b border-zinc-100 bg-gradient-to-b from-amber-50/60 to-white px-4 pb-14 pt-14 text-center">
        <p className="text-sm font-semibold text-amber-700">Centro de ayuda</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-zinc-900 sm:text-5xl">¿En qué te ayudamos?</h1>
        <p className="mx-auto mt-3 max-w-lg text-zinc-500">
          Tutoriales paso a paso para dejar tu negocio listo y sacarle todo el partido a tu agenda.
        </p>

        <HelpSearch items={searchItems}>
          <div className="mx-auto mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
            <span className="text-xs text-zinc-500">Lo más consultado:</span>
            {popular.map((a) => (
              <Link
                key={a.slug}
                href={`/ayuda/${a.slug}`}
                className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:border-zinc-300 hover:text-zinc-900"
              >
                {a.title}
              </Link>
            ))}
          </div>
        </HelpSearch>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14">
        <div className="space-y-12">
          {HELP_CATEGORIES.map((cat) => {
            const Icon = ICONS[cat.id]
            const articles = HELP_ARTICLES.filter((a) => a.category === cat.id)
            return (
              <div key={cat.id} id={cat.id} className="scroll-mt-20">
                <div className="mb-4 flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-zinc-900">{cat.title}</h2>
                    <p className="text-sm text-zinc-500">{cat.description}</p>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {articles.map((a) => (
                    <Link
                      key={a.slug}
                      href={`/ayuda/${a.slug}`}
                      className="group flex flex-col rounded-2xl border border-zinc-100 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-zinc-200 hover:shadow-lg hover:shadow-zinc-900/5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold text-zinc-900">{a.title}</p>
                        {a.plan && (
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            a.plan === 'Business' ? 'bg-zinc-900 text-white' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {a.plan}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-500">{a.summary}</p>
                      <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{a.minutes} min · {a.steps.length} pasos</span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-700" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </>
  )
}
