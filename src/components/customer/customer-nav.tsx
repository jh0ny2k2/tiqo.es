'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Search, CalendarDays, LogOut, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { Logo } from '@/components/brand/logo'

interface CustomerNavProps {
  userName?: string | null
  /** False on public pages for visitors without an account (default: signed in). */
  loggedIn?: boolean
}

export function CustomerNav({ userName, loggedIn = true }: CustomerNavProps) {
  const pathname  = usePathname()
  const router    = useRouter()
  const [open, setOpen] = useState(false)

  const signOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  const tabs = [
    { href: '/explorar',       label: 'Explorar',  icon: Search },
    { href: '/mi-cuenta/citas',label: 'Mis citas', icon: CalendarDays },
  ]

  const firstName = userName?.split(' ')[0] ?? ''
  const initials  = firstName ? firstName[0].toUpperCase() : '?'

  return (
    <nav className="sticky top-0 z-40 border-b border-zinc-100 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">

        {/* Logo */}
        <Link href="/explorar" className="flex items-center gap-2 mr-2">
          <Logo size="sm" />
        </Link>

        {/* Tabs — centered */}
        <div className="flex flex-1 items-center justify-center">
          <div className="flex items-center gap-0.5 rounded-xl bg-zinc-100 p-1">
            {tabs.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(href + '/')
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all',
                    active
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-700'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </Link>
              )
            })}
          </div>
        </div>

        {/* Visitors: sign in / sign up (only needed to book) */}
        {!loggedIn ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <Link href={`/auth/login?redirectTo=${encodeURIComponent(pathname)}`} className="rounded-xl px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100">
              Entrar
            </Link>
            <Link href={`/auth/register?redirectTo=${encodeURIComponent(pathname)}`} className="hidden rounded-xl bg-zinc-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-zinc-700 sm:block">
              Crear cuenta
            </Link>
          </div>
        ) : (
        /* User menu */
        <div className="relative">
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-zinc-100 transition-colors"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">
              {initials}
            </div>
            <span className="hidden text-sm font-medium text-zinc-700 sm:block">{firstName}</span>
            <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
          </button>

          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute right-0 top-full z-20 mt-1.5 w-48 rounded-xl border border-zinc-100 bg-white shadow-lg overflow-hidden">
                {userName && (
                  <div className="border-b border-zinc-50 bg-zinc-50/60 px-3 py-2.5">
                    <p className="text-xs font-medium text-zinc-500 truncate">{userName}</p>
                  </div>
                )}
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
        )}
      </div>
    </nav>
  )
}
