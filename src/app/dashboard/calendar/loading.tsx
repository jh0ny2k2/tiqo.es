import { Skeleton } from '@/components/ui/skeleton'

export default function CalendarLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando calendario">
      <div className="space-y-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="ml-auto h-7 w-40" />
        </div>
        <div className="grid grid-cols-[52px_1fr] sm:grid-cols-[52px_repeat(7,1fr)]">
          <div />
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className={`border-l border-zinc-100 p-2 ${i > 0 ? 'hidden sm:block' : ''}`}>
              <Skeleton className="mx-auto h-8 w-10" />
            </div>
          ))}
        </div>
        <div className="h-[420px] bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_63px,#f4f4f5_63px,#f4f4f5_64px)]" />
      </div>
    </div>
  )
}
