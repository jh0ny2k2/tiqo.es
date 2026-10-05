'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Search, ArrowRight, X } from 'lucide-react'

interface Item {
  slug: string
  title: string
  summary: string
  text: string
  category: string
}

function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function HelpSearch({ items, children }: { items: Item[]; children: React.ReactNode }) {
  const [q, setQ] = useState('')
  const query = normalize(q.trim())

  const results = useMemo(() => {
    if (!query) return []
    const words = query.split(/\s+/)
    return items
      .map((it) => {
        const hay = normalize(`${it.title} ${it.summary} ${it.text}`)
        const title = normalize(it.title)
        if (!words.every((w) => hay.includes(w))) return null
        const score = words.reduce((s, w) => s + (title.includes(w) ? 3 : 1), 0)
        return { it, score }
      })
      .filter((r): r is { it: Item; score: number } => r !== null)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.it)
  }, [items, query])

  return (
    <>
      <div className="relative mx-auto mt-8 max-w-xl">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busca: servicios, empleados, señal, cancelar…"
          aria-label="Buscar en la ayuda"
          className="w-full rounded-2xl border border-zinc-200 bg-white py-4 pl-12 pr-11 text-[15px] text-zinc-900 shadow-sm placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none focus:ring-4 focus:ring-zinc-900/5"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ('')}
            aria-label="Borrar búsqueda"
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {query ? (
        <div className="mx-auto mt-10 max-w-3xl px-4 pb-20">
          <p className="mb-4 text-sm text-zinc-500">
            {results.length} {results.length === 1 ? 'resultado' : 'resultados'} para “{q.trim()}”
          </p>
          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 p-10 text-center text-sm text-zinc-500">
              No hemos encontrado nada. Prueba con otra palabra o explora las categorías.
            </div>
          ) : (
            <div className="space-y-2">
              {results.map((r) => (
                <Link
                  key={r.slug}
                  href={`/ayuda/${r.slug}`}
                  className="group flex items-center gap-4 rounded-2xl border border-zinc-100 bg-white p-4 transition-all hover:border-zinc-200 hover:shadow-md"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-zinc-500">{r.category}</p>
                    <p className="font-semibold text-zinc-900">{r.title}</p>
                    <p className="mt-0.5 truncate text-sm text-zinc-500">{r.summary}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-600" />
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : (
        children
      )}
    </>
  )
}
