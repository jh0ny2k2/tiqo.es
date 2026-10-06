'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, RotateCw } from 'lucide-react'

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    void import('@/lib/sentry-client').then((m) => m.reportError(error))
  }, [error])

  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-4 py-16">
      <div className="max-w-sm text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
          <AlertTriangle className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-xl font-bold text-zinc-900">Algo ha fallado</h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          Ya nos ha llegado el aviso y lo revisaremos. Prueba otra vez; si sigue pasando, vuelve en unos minutos.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
          >
            <RotateCw className="h-4 w-4" /> Reintentar
          </button>
          <Link href="/" className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
            Ir al inicio
          </Link>
        </div>
        {error.digest && <p className="mt-6 text-[11px] text-zinc-400">Código: {error.digest}</p>}
      </div>
    </div>
  )
}
