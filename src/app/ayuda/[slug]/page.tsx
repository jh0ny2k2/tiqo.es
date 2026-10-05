import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { ArrowLeft, ArrowRight, Clock, Lightbulb, ChevronRight, Sparkles } from 'lucide-react'
import { HELP_ARTICLES, HELP_CATEGORIES, getArticle } from '@/lib/help-articles'

interface Props {
  params: Promise<{ slug: string }>
}

export const dynamicParams = false

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = getArticle(slug)
  return article
    ? { title: article.title, description: article.summary, alternates: { canonical: `/ayuda/${article.slug}` } }
    : {}
}

export default async function HelpArticlePage({ params }: Props) {
  const { slug } = await params
  const article = getArticle(slug)
  if (!article) notFound()

  const category = HELP_CATEGORIES.find((c) => c.id === article.category)!
  const siblings = HELP_ARTICLES.filter((a) => a.category === article.category)
  const index = siblings.findIndex((a) => a.slug === article.slug)
  const next = siblings[index + 1]
  const related = (article.related ?? [])
    .map((s) => getArticle(s))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10 lg:grid-cols-[1fr_260px]">
      <article className="min-w-0">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-1 text-sm text-zinc-500">
          <Link href="/ayuda" className="hover:text-zinc-700">Ayuda</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href={`/ayuda#${category.id}`} className="hover:text-zinc-700">{category.title}</Link>
        </nav>

        <h1 className="mt-3 text-3xl font-black tracking-tight text-zinc-900 sm:text-4xl">{article.title}</h1>
        <p className="mt-3 text-lg leading-relaxed text-zinc-500">{article.summary}</p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">
            <Clock className="h-3.5 w-3.5" /> {article.minutes} min
          </span>
          {article.plan && (
            <span className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
              article.plan === 'Business' ? 'bg-zinc-900 text-white' : 'bg-amber-100 text-amber-800'
            }`}>
              <Sparkles className="h-3 w-3" /> Plan {article.plan}
            </span>
          )}
          {article.goTo && (
            <Link
              href={article.goTo.href}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
            >
              {article.goTo.label} <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        {article.plan && (
          <p className="mt-4 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Esta función está incluida en el plan {article.plan}
            {article.plan === 'Pro' ? ' y en Business' : ''}. Puedes activarlo en{' '}
            <Link href="/dashboard/billing" className="font-semibold underline">Plan y facturación</Link>.
          </p>
        )}

        {/* Steps */}
        <ol className="relative mt-10 space-y-8">
          <div aria-hidden className="absolute bottom-4 left-[19px] top-4 w-px bg-zinc-100" />
          {article.steps.map((step, i) => (
            <li key={step.title} className="relative flex gap-5">
              <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-black text-white ring-4 ring-white">
                {i + 1}
              </span>
              <div className="min-w-0 pt-1.5">
                <h2 className="font-bold text-zinc-900">{step.title}</h2>
                {step.where && (
                  <p className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                    {step.where.map((w, j) => (
                      <span key={w + j} className="flex items-center gap-1">
                        {j > 0 && <ChevronRight className="h-3 w-3 text-zinc-300" />}
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-700">{w}</span>
                      </span>
                    ))}
                  </p>
                )}
                <p className="mt-2 leading-relaxed text-zinc-600">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* Tips */}
        {article.tips && article.tips.length > 0 && (
          <div className="mt-10 rounded-2xl border border-zinc-100 bg-zinc-50 p-5">
            <p className="flex items-center gap-2 font-semibold text-zinc-900">
              <Lightbulb className="h-4 w-4 text-amber-500" /> Consejos
            </p>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-zinc-600">
              {article.tips.map((t) => (
                <li key={t} className="flex gap-2"><span className="text-amber-500">•</span>{t}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Prev / next */}
        <div className="mt-10 flex flex-col gap-3 border-t border-zinc-100 pt-6 sm:flex-row sm:justify-between">
          <Link href="/ayuda" className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-zinc-900">
            <ArrowLeft className="h-4 w-4" /> Todos los tutoriales
          </Link>
          {next && (
            <Link href={`/ayuda/${next.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-900 hover:underline">
              Siguiente: {next.title} <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </article>

      {/* Sidebar */}
      <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
        {related.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Te puede interesar</p>
            <div className="mt-3 space-y-2">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  href={`/ayuda/${r.slug}`}
                  className="block rounded-xl border border-zinc-100 p-3 text-sm font-medium text-zinc-700 hover:border-zinc-200 hover:bg-zinc-50"
                >
                  {r.title}
                </Link>
              ))}
            </div>
          </div>
        )}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{category.title}</p>
          <div className="mt-3 space-y-1">
            {siblings.map((s) => (
              <Link
                key={s.slug}
                href={`/ayuda/${s.slug}`}
                className={`block rounded-lg px-3 py-1.5 text-sm ${
                  s.slug === article.slug ? 'bg-zinc-900 font-medium text-white' : 'text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                {s.title}
              </Link>
            ))}
          </div>
        </div>
      </aside>
    </div>
  )
}
