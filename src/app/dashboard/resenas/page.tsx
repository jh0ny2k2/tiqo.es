import Link from 'next/link'
import { Star, MessageSquareText } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { requireOwner } from '@/lib/business'
import { formatDate } from '@/lib/utils'
import { ReviewVisibility } from '@/components/dashboard/review-visibility'

interface Row {
  id: string
  rating: number
  comment: string | null
  is_public: boolean
  created_at: string
  author_name: string | null
  customers: { name: string } | null
  appointments: { start_time: string; services: { name: string } | null; employees: { name: string } | null } | null
}

function Stars({ value, size = 'h-4 w-4' }: { value: number; size?: string }) {
  return (
    <span className="flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${size} ${n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'}`} />
      ))}
    </span>
  )
}

export default async function ReviewsPage() {
  const supabase = await createClient()
  const { businessId } = await requireOwner()

  const [{ data }, { data: biz }] = await Promise.all([
    supabase
      .from('reviews')
      .select('id, rating, comment, is_public, created_at, author_name, customers(name), appointments(start_time, services(name), employees(name))')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('businesses').select('slug, ask_for_reviews').eq('id', businessId).single(),
  ])

  const reviews = (data ?? []) as unknown as Row[]
  const visible = reviews.filter((r) => r.is_public)
  const avg = visible.length ? visible.reduce((s, r) => s + r.rating, 0) / visible.length : 0
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: visible.filter((r) => r.rating === n).length }))

  return (
    <div className="max-w-3xl space-y-5 pb-24 lg:pb-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Reseñas</h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Lo que opinan tus clientes. {biz?.ask_for_reviews === false
            ? 'Ahora mismo no se pide opinión por email (lo puedes activar en Configuración).'
            : 'Les pedimos su opinión por email unas horas después de cada cita.'}
        </p>
      </div>

      <div className="grid gap-4 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
        <div className="text-center sm:px-4">
          <p className="text-4xl font-bold tabular-nums text-zinc-900">{visible.length ? avg.toFixed(1).replace('.', ',') : '–'}</p>
          <div className="mt-1 flex justify-center"><Stars value={avg} /></div>
          <p className="mt-1 text-xs text-zinc-500">{visible.length} reseña{visible.length !== 1 ? 's' : ''} pública{visible.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="space-y-1.5">
          {dist.map(({ n, count }) => (
            <div key={n} className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="w-3 tabular-nums">{n}</span>
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${visible.length ? (count / visible.length) * 100 : 0}%` }} />
              </div>
              <span className="w-6 text-right tabular-nums">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-200 bg-white px-5 py-14 text-center">
          <MessageSquareText className="h-7 w-7 text-zinc-300" />
          <p className="font-semibold text-zinc-700">Todavía no tienes reseñas</p>
          <p className="max-w-sm text-sm text-zinc-500">
            Llegarán solas: después de cada cita le mandamos al cliente un email para que te valore.
          </p>
          {biz?.slug && (
            <Link href={`/negocio/${biz.slug}`} target="_blank" className="mt-2 text-sm font-medium text-zinc-900 underline">
              Ver mi página pública
            </Link>
          )}
        </div>
      ) : (
        <div className="divide-y divide-zinc-50 rounded-2xl border border-zinc-100 bg-white shadow-sm">
          {reviews.map((r) => (
            <div key={r.id} className={`flex gap-3 px-5 py-4 ${r.is_public ? '' : 'bg-zinc-50/70'}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Stars value={r.rating} size="h-3.5 w-3.5" />
                  <span className="text-sm font-semibold text-zinc-900">{r.customers?.name ?? r.author_name ?? 'Cliente'}</span>
                  {!r.is_public && (
                    <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">Oculta</span>
                  )}
                </div>
                {r.comment
                  ? <p className="mt-1.5 text-sm leading-relaxed text-zinc-700">{r.comment}</p>
                  : <p className="mt-1.5 text-sm italic text-zinc-500">Sin comentario</p>}
                <p className="mt-1.5 text-xs text-zinc-500">
                  {[
                    r.appointments?.services?.name,
                    r.appointments?.employees?.name && `con ${r.appointments.employees.name}`,
                    formatDate(r.created_at, "d 'de' MMMM yyyy"),
                  ].filter(Boolean).join(' · ')}
                </p>
              </div>
              <ReviewVisibility reviewId={r.id} isPublic={r.is_public} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
