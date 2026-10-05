'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { slugify } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { switchBusiness } from '@/app/dashboard/actions'

export function NewLocationForm() {
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres')
      return
    }
    setError(null)
    setLoading(true)

    const { data, error: rpcError } = await createClient().rpc('create_business', {
      p_name: name.trim(),
      p_slug: slugify(name) || `local-${Date.now()}`,
      p_phone: phone || null,
      p_address: address || null,
      p_city: city || null,
    })

    if (rpcError) {
      setError(rpcError.message.replace(/^PLAN_LIMIT:\s*/, '') || 'No se pudo crear el local')
      setLoading(false)
      return
    }

    await switchBusiness((data as { id: string }).id)
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
      <Input label="Nombre del local *" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Barbería Centro" />
      <div className="grid grid-cols-2 gap-3">
        <Input label="Ciudad" value={city} onChange={(e) => setCity(e.target.value)} />
        <Input label="Teléfono" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <Input label="Dirección" value={address} onChange={(e) => setAddress(e.target.value)} />
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
      <p className="text-xs text-zinc-500">
        Se crea con un horario por defecto (L-V 9:00-19:00, S 9:00-14:00). Después añade servicios y profesionales.
      </p>
      <Button type="submit" fullWidth loading={loading}>Crear local</Button>
    </form>
  )
}
