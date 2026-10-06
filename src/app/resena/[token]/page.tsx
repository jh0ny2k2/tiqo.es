import Link from 'next/link'
import { PoweredByTiqo } from '@/components/powered-by-tiqo'
import type { Metadata } from 'next'
import { Star } from 'lucide-react'
import { createPublicClient } from '@/lib/supabase/public'
import { formatDate } from '@/lib/utils'
import { ReviewForm } from '@/components/reviews/review-form'
import { submitReviewByToken } from './actions'
import { Logo } from '@/components/brand/logo'

export const metadata: Metadata = {
  title: 'Deja tu opinión',
  robots: { index: false, follow: false },
}

interface Context {
  business_name: string
  business_slug: string
  logo_url: string | null
  service_name: string | null
  employee_name: string | null
  start_time: string
  customer_name: string | null
  can_review: boolean
  existing_rating: number | null
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface Props {
  params: Promise<{ token: string }>
  searchParams: Promise<{ rating?: string }>
}

export default async function ReviewPage({ params, searchParams }: Props) {
  const [{ token }, { rating }] = await Promise.all([params, searchParams])

  const { data } = UUID_RE.test(token)
    ? await createPublicClient().rpc('get_review_context', { p_token: token }).maybeSingle<Context>()
    : { data: null }

  const initial = Number(rating)
  const initialRating = Number.isInteger(initial) && initial >= 1 && initial <= 5 ? initial : 0

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50">
      <header className="border-b border-zinc-100 bg-white">
        <div className="mx-auto flex h-14 max-w-lg items-center px-4">
          <Link href="/" className="flex items-center gap-2">
            <Logo size="sm" />
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-10">
        <div className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
          {!data ? (
            <div className="py-6 text-center">
              <p className="text-lg font-bold text-zinc-900">Enlace no válido</p>
              <p className="mt-1 text-sm text-zinc-500">Puede que esté incompleto. Ábrelo de nuevo desde el email que te enviamos.</p>
            </div>
          ) : data.existing_rating ? (
            <div className="py-6 text-center">
              <div className="flex justify-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className={`h-7 w-7 ${n <= data.existing_rating! ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'}`} />
                ))}
              </div>
              <p className="mt-3 text-lg font-bold text-zinc-900">Ya valoraste esta cita</p>
              <p className="mt-1 text-sm text-zinc-500">¡Gracias por tu opinión sobre {data.business_name}!</p>
              <Link href={`/negocio/${data.business_slug}`} className="mt-5 inline-block text-sm font-semibold text-zinc-900 underline">
                Ver {data.business_name}
              </Link>
            </div>
          ) : !data.can_review ? (
            <div className="py-6 text-center">
              <p className="text-lg font-bold text-zinc-900">Esta cita no se puede valorar</p>
              <p className="mt-1 text-sm text-zinc-500">Solo se pueden valorar las citas a las que has ido.</p>
            </div>
          ) : (
            <>
              <div className="mb-6 text-center">
                {data.logo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={data.logo_url} alt="" className="mx-auto mb-3 h-14 w-14 rounded-2xl object-cover" />
                )}
                <h1 className="text-xl font-bold text-zinc-900">
                  {data.customer_name ? `${data.customer_name}, ¿qué tal en ${data.business_name}?` : `¿Qué tal en ${data.business_name}?`}
                </h1>
                <p className="mt-1 text-sm text-zinc-500">
                  {[data.service_name, data.employee_name && `con ${data.employee_name}`].filter(Boolean).join(' ')}
                  {' · '}
                  {formatDate(data.start_time, "d 'de' MMMM")}
                </p>
              </div>

              <ReviewForm
                initialRating={initialRating}
                onSubmit={submitReviewByToken.bind(null, token)}
                done={
                  <Link
                    href={`/negocio/${data.business_slug}`}
                    className="inline-flex items-center justify-center rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
                  >
                    Reservar otra vez
                  </Link>
                }
              />
              <p className="mt-4 text-center text-xs text-zinc-500">
                Se publicará con tu nombre y la inicial de tu apellido.
              </p>
            </>
          )}
        </div>
      </main>

      <PoweredByTiqo source="resena" slug={data?.business_slug} />
    </div>
  )
}
