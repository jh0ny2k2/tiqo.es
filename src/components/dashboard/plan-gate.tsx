'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Lock, ArrowRight } from 'lucide-react'

interface Props {
  locked: boolean
  isOwner: boolean
  children: React.ReactNode
}

export function PlanGate({ locked, isOwner, children }: Props) {
  const pathname = usePathname()
  if (!locked || pathname.startsWith('/dashboard/billing')) return <>{children}</>

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-full max-w-md rounded-3xl border border-zinc-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50">
          <Lock className="h-6 w-6 text-amber-500" />
        </div>
        <h1 className="text-xl font-bold text-zinc-900">Tu prueba gratuita ha terminado</h1>
        <p className="mt-2 text-sm text-zinc-500">
          {isOwner
            ? 'Elige un plan para seguir gestionando tu agenda. Tus datos, clientes y citas siguen guardados.'
            : 'El propietario del negocio tiene que activar un plan para seguir usando Tiqo.'}
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          Mientras tanto, tu página pública no acepta reservas nuevas.
        </p>
        {isOwner && (
          <Link
            href="/dashboard/billing"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 transition-colors"
          >
            Ver planes
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  )
}
