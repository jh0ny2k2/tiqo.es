'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Check, ChevronRight, X, Rocket, Copy, ExternalLink } from 'lucide-react'
import { markOnboarding, type OnboardingFlag } from '@/app/dashboard/actions'
import { cn } from '@/lib/utils'

export interface OnboardingStep {
  key: string
  title: string
  text: string
  done: boolean
  href?: string
  cta?: string
  /** Manual step: a "Ya está" button marks it done. */
  flag?: OnboardingFlag
}

interface Props {
  steps: OnboardingStep[]
  publicUrl: string
}

export function OnboardingChecklist({ steps, publicUrl }: Props) {
  const [pending, startTransition] = useTransition()
  const [copied, setCopied] = useState(false)
  const [hidden, setHidden] = useState(false)

  const done = steps.filter((s) => s.done).length
  const pct = Math.round((done / steps.length) * 100)
  const nextKey = steps.find((s) => !s.done)?.key

  const mark = (flag: OnboardingFlag) => startTransition(() => markOnboarding(flag))

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copia tu enlace:', publicUrl)
    }
    mark('shared')
  }

  if (hidden) return null

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-sm">
      <div className="flex items-start gap-3 border-b border-zinc-50 px-5 py-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <Rocket className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-zinc-900">Primeros pasos</p>
          <p className="text-sm text-zinc-500">
            {done === steps.length
              ? '¡Todo listo! Ya puedes recibir reservas.'
              : `${done} de ${steps.length} hechos · deja tu página lista para recibir reservas`}
          </p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => { setHidden(true); mark('dismissed') }}
          aria-label="Ocultar primeros pasos"
          title="Ocultar"
          className="shrink-0 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ol className="divide-y divide-zinc-50">
        {steps.map((s, i) => {
          const isNext = s.key === nextKey
          return (
            <li key={s.key} className={cn('flex items-start gap-3 px-5 py-3.5', isNext && 'bg-amber-50/40')}>
              <span
                className={cn(
                  'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  s.done ? 'bg-emerald-500 text-white' : isNext ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-500',
                )}
              >
                {s.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm font-semibold', s.done ? 'text-zinc-400 line-through' : 'text-zinc-900')}>{s.title}</p>
                {!s.done && <p className="mt-0.5 text-sm text-zinc-500">{s.text}</p>}

                {!s.done && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {s.key === 'share' ? (
                      <>
                        <button
                          type="button"
                          onClick={copy}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700"
                        >
                          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copied ? 'Copiado' : 'Copiar mi enlace'}
                        </button>
                        <a
                          href={publicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Ver mi página
                        </a>
                      </>
                    ) : s.href && (
                      <Link
                        href={s.href}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold',
                          isNext ? 'bg-zinc-900 text-white hover:bg-zinc-700' : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200',
                        )}
                      >
                        {s.cta ?? 'Ir'} <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    {s.flag && s.key !== 'share' && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => mark(s.flag!)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-60"
                      >
                        Ya está bien así
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
