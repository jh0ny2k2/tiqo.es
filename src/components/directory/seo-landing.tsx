import Link from 'next/link'
import { Check, ChevronDown, ArrowRight } from 'lucide-react'
import { DirectoryShell } from './directory-shell'
import { SEO_PAGE_LIST, type SeoPage } from '@/lib/seo-pages'

/** Marketing article for owners (software para barberías, guías…). */
export function SeoLanding({ page }: { page: SeoPage }) {
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  }
  const others = SEO_PAGE_LIST.filter((p) => p.slug !== page.slug)

  return (
    <DirectoryShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }} />
      <article className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-black leading-tight tracking-tight text-zinc-900 sm:text-5xl">{page.h1}</h1>
        <p className="mt-4 text-lg text-zinc-600">{page.intro}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/auth/register" className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-700">
            Probar 30 días gratis <ArrowRight className="h-4 w-4" />
          </Link>
          <span className="text-sm text-zinc-500">Sin tarjeta · sin permanencia</span>
        </div>

        <div className="mt-12 space-y-10">
          {page.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="text-2xl font-bold text-zinc-900">{s.heading}</h2>
              {s.paragraphs?.map((p) => <p key={p.slice(0, 40)} className="mt-3 leading-relaxed text-zinc-700">{p}</p>)}
              {s.bullets && (
                <ul className="mt-4 space-y-2.5">
                  {s.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-zinc-700">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" /> <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-zinc-900">Preguntas frecuentes</h2>
          <div className="mt-4 divide-y divide-zinc-100 rounded-2xl border border-zinc-100 bg-white">
            {page.faqs.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-zinc-900">
                  {f.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2 text-zinc-600">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="mt-12 rounded-3xl bg-zinc-900 p-8 text-white">
          <p className="text-2xl font-bold">Empieza hoy, gratis</p>
          <p className="mt-2 text-zinc-400">30 días con todo incluido. Si no te convence, no pagas nada.</p>
          <Link href="/auth/register" className="mt-5 inline-flex rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-amber-300">
            Crear mi página de reservas
          </Link>
        </div>

        <nav className="mt-12 border-t border-zinc-100 pt-6" aria-label="Más artículos">
          <p className="text-sm font-semibold text-zinc-500">También te puede interesar</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {others.map((o) => (
              <li key={o.slug}>
                <Link href={`/${o.slug}`} className="block rounded-xl border border-zinc-100 bg-white px-4 py-3 text-sm font-medium text-zinc-800 hover:border-zinc-200">
                  {o.h1}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </article>
    </DirectoryShell>
  )
}
