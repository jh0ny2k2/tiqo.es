'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { getDayName } from '@/lib/utils'
import { Check } from 'lucide-react'
import { markOnboarding } from '@/app/dashboard/actions'
import type { BusinessHour, DayOfWeek } from '@/types/database'

interface Props {
  businessId: string
  hours: BusinessHour[]
}

interface HourEntry {
  id?: string
  day_of_week: DayOfWeek
  open_time: string
  close_time: string
  is_closed: boolean
}

const ALL_DAYS: DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6]

export function HoursSettingsForm({ businessId, hours }: Props) {
  const router = useRouter()
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)

  const [entries, setEntries] = useState<HourEntry[]>(() =>
    ALL_DAYS.map((day) => {
      const existing = hours.find((h) => h.day_of_week === day)
      return existing
        ? {
            id: existing.id,
            day_of_week: day,
            open_time: existing.open_time.slice(0, 5),
            close_time: existing.close_time.slice(0, 5),
            is_closed: existing.is_closed,
          }
        : { day_of_week: day, open_time: '09:00', close_time: '19:00', is_closed: false }
    })
  )

  const update = (day: DayOfWeek, patch: Partial<HourEntry>) => {
    setEntries((prev) => prev.map((e) => (e.day_of_week === day ? { ...e, ...patch } : e)))
  }

  const save = async () => {
    setLoading(true)
    const supabase = createClient()

    for (const entry of entries) {
      if (entry.id) {
        await supabase
          .from('business_hours')
          .update({
            open_time: entry.open_time,
            close_time: entry.close_time,
            is_closed: entry.is_closed,
          })
          .eq('id', entry.id)
      } else {
        await supabase.from('business_hours').insert({
          business_id: businessId,
          day_of_week: entry.day_of_week,
          open_time: entry.open_time,
          close_time: entry.close_time,
          is_closed: entry.is_closed,
        })
      }
    }

    await markOnboarding('hours').catch(() => {})
    setLoading(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
    router.refresh()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Horario del negocio</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {entries.map((entry) => (
            <div key={entry.day_of_week} className="flex items-center gap-3 py-1.5">
              <span className="w-24 shrink-0 text-sm font-medium text-zinc-700">
                {getDayName(entry.day_of_week)}
              </span>

              <button
                type="button"
                onClick={() => update(entry.day_of_week, { is_closed: !entry.is_closed })}
                className={`h-5 w-9 shrink-0 rounded-full transition-colors ${
                  !entry.is_closed ? 'bg-zinc-900' : 'bg-zinc-200'
                }`}
              >
                <div
                  className={`mx-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    !entry.is_closed ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>

              {entry.is_closed ? (
                <span className="text-sm text-zinc-500">Cerrado</span>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={entry.open_time}
                    onChange={(e) => update(entry.day_of_week, { open_time: e.target.value })}
                    className="rounded-lg border border-zinc-200 px-2 py-1 text-sm focus:border-zinc-900 focus:outline-none"
                  />
                  <span className="text-zinc-500">–</span>
                  <input
                    type="time"
                    value={entry.close_time}
                    onChange={(e) => update(entry.day_of_week, { close_time: e.target.value })}
                    className="rounded-lg border border-zinc-200 px-2 py-1 text-sm focus:border-zinc-900 focus:outline-none"
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <Button onClick={save} loading={loading} className={saved ? 'bg-emerald-600 hover:bg-emerald-600' : ''}>
            {saved ? <><Check className="h-4 w-4 mr-1.5" />Guardado</> : 'Guardar horario'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
