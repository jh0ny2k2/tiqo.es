import { Skeleton } from './skeleton'

/** Top bar placeholder for customer pages (their nav lives in the page). */
function BarSkeleton() {
  return (
    <div className="border-b border-zinc-100 bg-white">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>
    </div>
  )
}

/** Grid of business cards (Explorar). */
export function ExploreSkeleton() {
  return (
    <div className="min-h-dvh bg-[#f5f5f4]" aria-busy="true" aria-label="Cargando">
      <BarSkeleton />
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-12 w-full rounded-2xl" />
        <div className="flex gap-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-8 w-24 rounded-full" />)}</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-zinc-100 bg-white">
              <Skeleton className="h-32 w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** List of cards (Mis citas, Cambiar hora, Reservar). */
export function ListPageSkeleton({ hero = false }: { hero?: boolean }) {
  return (
    <div className="min-h-dvh bg-[#f8f8f9]" aria-busy="true" aria-label="Cargando">
      <BarSkeleton />
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
        {hero ? <Skeleton className="h-52 w-full rounded-2xl" /> : <Skeleton className="h-8 w-56" />}
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 rounded-2xl border border-zinc-100 bg-white p-4">
            <Skeleton className="h-12 w-12 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>
    </div>
  )
}
