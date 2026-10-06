'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard, Calendar, CalendarCheck, BarChart3,
  Scissors, Users, UserRound, Settings, CreditCard, KeyRound,
  ExternalLink, Zap, Check, Plus, Menu, X, LifeBuoy, CalendarOff, Star, Gift, Monitor,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { PLANS, type PlanState } from '@/lib/plans'
import { switchBusiness } from '@/app/dashboard/actions'

interface Location { id: string; name: string; slug: string; logo_url: string | null; city: string | null }
interface Props {
  business: Location
  role: string
  plan: PlanState
  locations: Location[]
}

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  exact?: boolean
  ownerOnly?: boolean
}
interface NavGroup { label?: string; items: NavItem[] }

const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { href: '/dashboard',              label: 'Inicio',       icon: LayoutDashboard, exact: true },
      { href: '/dashboard/calendar',     label: 'Calendario',   icon: Calendar },
      { href: '/dashboard/appointments', label: 'Citas',        icon: CalendarCheck },
      { href: '/dashboard/stats',        label: 'Estadísticas', icon: BarChart3, ownerOnly: true },
    ],
  },
  {
    label: 'Gestión',
    items: [
      { href: '/dashboard/services',  label: 'Servicios', icon: Scissors,  ownerOnly: true },
      { href: '/dashboard/employees', label: 'Empleados', icon: UserRound, ownerOnly: true },
      { href: '/dashboard/ausencias', label: 'Ausencias', icon: CalendarOff, ownerOnly: true },
      { href: '/dashboard/pantalla',  label: 'Pantalla del local', icon: Monitor, ownerOnly: true },
      { href: '/dashboard/customers', label: 'Clientes',  icon: Users,     ownerOnly: true },
      { href: '/dashboard/resenas',   label: 'Reseñas',   icon: Star,      ownerOnly: true },
    ],
  },
  {
    label: 'Cuenta',
    items: [
      { href: '/dashboard/settings', label: 'Configuración',     icon: Settings,   ownerOnly: true },
      { href: '/dashboard/billing',  label: 'Plan y facturación', icon: CreditCard, ownerOnly: true },
      { href: '/dashboard/invitar',  label: 'Invita y gana', icon: Gift,  ownerOnly: true },
      { href: '/dashboard/api',      label: 'API',               icon: KeyRound,   ownerOnly: true },
      { href: '/ayuda',              label: 'Ayuda',             icon: LifeBuoy },
    ],
  },
]

function planLabel(plan: PlanState): { title: string; text: string; tone: 'muted' | 'warn' | 'danger' } {
  if (plan.expired) return { title: 'Prueba terminada', text: 'Elige un plan para seguir', tone: 'danger' }
  if (plan.isTrial) {
    const d = plan.trialDaysLeft ?? 0
    return { title: 'Prueba gratis', text: `Quedan ${d} día${d !== 1 ? 's' : ''}`, tone: d <= 5 ? 'warn' : 'muted' }
  }
  const name = PLANS[plan.plan as 'pro' | 'business'].name
  return {
    title: `Plan ${name}`,
    text: plan.status === 'past_due' ? 'Pago pendiente' : 'Activo',
    tone: plan.status === 'past_due' ? 'warn' : 'muted',
  }
}

function LocationLogo({ loc, size = 'md' }: { loc: Location; size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-9 w-9 rounded-xl'
  return (
    <div className={cn('flex shrink-0 items-center justify-center overflow-hidden bg-white/10 ring-1 ring-white/10', cls)}>
      {loc.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={loc.logo_url} alt="" className="h-full w-full object-cover" />
      ) : (
        <Scissors className="h-3.5 w-3.5 text-white" />
      )}
    </div>
  )
}

export function DashboardSidebar({ business, role, plan, locations }: Props) {
  const pathname = usePathname()
  const isOwner = role === 'owner'
  const label = planLabel(plan)
  const canAddLocation = isOwner && plan.plan === 'business' && locations.length < PLANS.business.maxLocations

  const groups = NAV_GROUPS
    .map((g) => ({ ...g, items: g.items.filter((i) => isOwner || !i.ownerOnly) }))
    .filter((g) => g.items.length > 0)
  const allItems = groups.flatMap((g) => g.items)

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + '/')

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside className="hidden w-60 shrink-0 flex-col bg-zinc-950 lg:flex">

        {/* Business identity */}
        <div className="px-3 py-4">
          <div className="flex items-center gap-3 px-1.5 py-1.5">
            <LocationLogo loc={business} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{business.name}</p>
              <p className="mt-0.5 truncate text-[11px] text-white/40">
                {isOwner ? 'Propietario' : 'Empleado'}{business.city ? ` · ${business.city}` : ''}
              </p>
            </div>
          </div>

          {/* Locations: always visible when there is more than one */}
          {locations.length > 1 && (
            <div className="mt-3">
              <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-white/30">
                Tus locales
              </p>
              <div className="space-y-0.5">
                {locations.map((loc) => {
                  const current = loc.id === business.id
                  return (
                    <form key={loc.id} action={switchBusiness.bind(null, loc.id)}>
                      <button
                        type="submit"
                        disabled={current}
                        title={current ? 'Local actual' : `Cambiar a ${loc.name}`}
                        className={cn(
                          'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors',
                          current ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                        )}
                      >
                        <LocationLogo loc={loc} size="sm" />
                        <span className={cn('min-w-0 flex-1 truncate text-sm', current ? 'font-medium text-white' : 'text-white/60')}>
                          {loc.name}
                        </span>
                        {current && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                      </button>
                    </form>
                  )
                })}
              </div>
            </div>
          )}

          {canAddLocation && (
            <Link
              href="/dashboard/locations/new"
              className="mt-2 flex items-center gap-2 rounded-lg border border-dashed border-white/15 px-2.5 py-1.5 text-xs font-medium text-white/50 hover:border-white/30 hover:bg-white/[0.04] hover:text-white/80 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir otro local
            </Link>
          )}
        </div>

        <div className="mx-4 h-px bg-white/[0.06]" />

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {groups.map((group, gi) => (
            <div key={gi}>
              {group.label && (
                <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-white/30">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href, item.exact)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all',
                        active
                          ? 'bg-white/10 text-white'
                          : 'text-white/50 hover:bg-white/[0.06] hover:text-white/90'
                      )}
                    >
                      <item.icon className={cn('h-4 w-4 shrink-0 transition-colors', active ? 'text-white' : 'text-white/40 group-hover:text-white/70')} />
                      {item.label}
                      {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white/60" />}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mx-4 h-px bg-white/[0.06]" />

        {/* Bottom: public link + plan */}
        <div className="px-3 py-3 space-y-1">
          <Link
            href={`/negocio/${business.slug}`}
            target="_blank"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-white/40 hover:bg-white/[0.06] hover:text-white/80 transition-all"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            Ver mi página
          </Link>
          <Link
            href={isOwner ? '/dashboard/billing' : '#'}
            className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 py-2 hover:bg-white/[0.07] transition-colors"
          >
            <Zap className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white/70">{label.title}</p>
              <p className={cn(
                'text-[10px] leading-none mt-0.5',
                label.tone === 'danger' ? 'text-red-400' : label.tone === 'warn' ? 'text-amber-400' : 'text-white/30'
              )}>
                {label.text}
              </p>
            </div>
            {isOwner && (plan.isTrial || plan.expired) && (
              <span className="shrink-0 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                Mejorar
              </span>
            )}
          </Link>
        </div>
      </aside>

      {/* ── Mobile ── */}
      <MobileNav
        business={business}
        isOwner={isOwner}
        locations={locations}
        canAddLocation={canAddLocation}
        items={allItems}
        planLabel={label}
        showUpgrade={isOwner && (plan.isTrial || plan.expired)}
        isActive={isActive}
      />
    </>
  )
}

const MOBILE_TABS = ['/dashboard', '/dashboard/calendar', '/dashboard/appointments', '/dashboard/customers']

interface MobileNavProps {
  business: Location
  isOwner: boolean
  locations: Location[]
  canAddLocation: boolean
  items: NavItem[]
  planLabel: { title: string; text: string; tone: 'muted' | 'warn' | 'danger' }
  showUpgrade: boolean
  isActive: (href: string, exact?: boolean) => boolean
}

function MobileNav({ business, isOwner, locations, canAddLocation, items, planLabel: label, showUpgrade, isActive }: MobileNavProps) {
  const [open, setOpen] = useState(false)
  const tabs = items.filter((i) => MOBILE_TABS.includes(i.href))
  const more = items.filter((i) => !MOBILE_TABS.includes(i.href))
  const moreActive = more.some((i) => isActive(i.href, i.exact))

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-zinc-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="flex h-16 items-stretch">
          {tabs.map((item) => {
            const active = isActive(item.href, item.exact)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                  active ? 'text-zinc-900' : 'text-zinc-500'
                )}
              >
                <item.icon className={cn('h-5 w-5', active && 'text-zinc-900')} />
                <span>{item.label}</span>
              </Link>
            )
          })}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={cn(
              'flex flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
              moreActive || open ? 'text-zinc-900' : 'text-zinc-500'
            )}
          >
            <Menu className="h-5 w-5" />
            <span>Más</span>
          </button>
        </div>
      </nav>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Más opciones">
          <div className="absolute inset-0 bg-zinc-950/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />

          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between bg-white/95 px-5 pb-2 pt-3 backdrop-blur">
              <div className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-zinc-200" />
              <p className="mt-3 text-base font-bold text-zinc-900">Menú</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="mt-3 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 px-5 pt-2">
              {/* Locations */}
              <div className="rounded-2xl border border-zinc-100 bg-zinc-50/70 p-2">
                {locations.map((loc) => {
                  const current = loc.id === business.id
                  return (
                    <form key={loc.id} action={switchBusiness.bind(null, loc.id)}>
                      <button
                        type="submit"
                        disabled={current}
                        className={cn('flex w-full items-center gap-3 rounded-xl p-2 text-left', !current && 'active:bg-zinc-100')}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-zinc-900">
                          {loc.logo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={loc.logo_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <Scissors className="h-4 w-4 text-white" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-zinc-900">{loc.name}</p>
                          <p className="truncate text-xs text-zinc-500">
                            {current ? (isOwner ? 'Propietario · local actual' : 'Empleado · local actual') : `Cambiar a este local${loc.city ? ` · ${loc.city}` : ''}`}
                          </p>
                        </div>
                        {current && <Check className="h-4 w-4 shrink-0 text-emerald-500" />}
                      </button>
                    </form>
                  )
                })}
                {canAddLocation && (
                  <Link
                    href="/dashboard/locations/new"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-xl p-2 text-sm font-medium text-zinc-600 active:bg-zinc-100"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-dashed border-zinc-300">
                      <Plus className="h-4 w-4" />
                    </div>
                    Añadir local
                  </Link>
                )}
              </div>

              {/* Sections */}
              {more.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {more.map((item) => {
                    const active = isActive(item.href, item.exact)
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                          'flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-colors',
                          active ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-100 bg-white text-zinc-700 active:bg-zinc-50'
                        )}
                      >
                        <item.icon className="h-5 w-5" />
                        <span className="text-[11px] font-medium leading-tight">{item.label}</span>
                      </Link>
                    )
                  })}
                </div>
              )}

              {/* Public page + plan */}
              <div className="space-y-2">
                <Link
                  href={`/negocio/${business.slug}`}
                  target="_blank"
                  className="flex items-center gap-3 rounded-2xl border border-zinc-100 p-3 text-sm font-medium text-zinc-700 active:bg-zinc-50"
                >
                  <ExternalLink className="h-4 w-4 text-zinc-500" />
                  Ver mi página pública
                </Link>
                {isOwner && (
                  <Link
                    href="/dashboard/billing"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-2xl bg-zinc-950 p-3 text-white"
                  >
                    <Zap className="h-4 w-4 shrink-0 text-amber-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{label.title}</p>
                      <p className={cn(
                        'text-xs',
                        label.tone === 'danger' ? 'text-red-400' : label.tone === 'warn' ? 'text-amber-400' : 'text-white/50'
                      )}>
                        {label.text}
                      </p>
                    </div>
                    {showUpgrade && (
                      <span className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-zinc-900">Mejorar</span>
                    )}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
