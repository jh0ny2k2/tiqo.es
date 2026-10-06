'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { LogOut, ChevronDown, Bell, ExternalLink } from 'lucide-react'
import { getInitials } from '@/lib/utils'
import type { User } from '@supabase/supabase-js'

interface Business { name: string; slug: string }
interface Props { user: User; business: Business | null }

const PAGE_TITLES: Record<string, string> = {
  '/dashboard':              'Inicio',
  '/dashboard/calendar':     'Calendario',
  '/dashboard/appointments': 'Citas',
  '/dashboard/services':     'Servicios',
  '/dashboard/employees':    'Empleados',
  '/dashboard/customers':    'Clientes',
  '/dashboard/settings':     'Configuración',
  '/dashboard/stats':        'Estadísticas',
  '/dashboard/billing':      'Plan y facturación',
  '/dashboard/ausencias':    'Ausencias',
  '/dashboard/api':          'API',
  '/dashboard/locations/new':'Nuevo local',
}

export function DashboardHeader({ user, business }: Props) {
  const router   = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  const signOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/auth/login')
    router.refresh()
  }

  const name     = (user.user_metadata?.full_name as string) ?? user.email ?? 'Usuario'
  const initials = getInitials(name)
  const pageTitle = PAGE_TITLES[pathname] ?? 'Dashboard'

  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-zinc-100 bg-white px-4 sm:px-6">

      {/* Page title — desktop */}
      <div className="hidden lg:block">
        <p className="font-semibold text-zinc-900 text-[15px]">{pageTitle}</p>
      </div>

      {/* Section + business — mobile only */}
      <div className="min-w-0 lg:hidden">
        <p className="truncate text-[15px] font-semibold leading-tight text-zinc-900">{pageTitle}</p>
        {business && <p className="truncate text-[11px] leading-tight text-zinc-500">{business.name}</p>}
      </div>

      <div className="flex-1" />

      {/* Actions */}
      <div className="flex items-center gap-1.5">

        {/* Public page shortcut */}
        {business && (
          <Link
            href={`/negocio/${business.slug}`}
            target="_blank"
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            Mi página
          </Link>
        )}

        {/* Notifications placeholder */}
        <button className="relative flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 transition-colors">
          <Bell className="h-4 w-4" />
        </button>

        {/* User menu */}
        <div className="relative">
          <button
            onClick={() => setOpen(!open)}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-zinc-100 transition-colors"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">
              {initials}
            </div>
            <span className="hidden text-sm font-medium text-zinc-700 sm:block">{name.split(' ')[0]}</span>
            <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
          </button>

          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute right-0 top-full z-20 mt-1.5 w-52 rounded-xl border border-zinc-100 bg-white shadow-lg overflow-hidden">
                <div className="border-b border-zinc-50 bg-zinc-50/60 px-3 py-2.5">
                  <p className="text-sm font-semibold text-zinc-900 truncate">{name}</p>
                  <p className="text-xs text-zinc-500 truncate">{user.email}</p>
                </div>
                <div className="p-1">
                  <button
                    onClick={signOut}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
