'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Send } from 'lucide-react'
import { Honeypot, Turnstile } from '@/components/turnstile'
import { sendContactMessage, type ContactState } from './actions'

const TOPICS = [
  { value: 'negocio', label: 'Quiero usar Tiqo en mi negocio' },
  { value: 'soporte', label: 'Necesito ayuda con mi cuenta' },
  { value: 'cliente', label: 'Soy cliente de una barbería' },
  { value: 'otro', label: 'Otro' },
]

const input =
  'w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none focus:ring-4 focus:ring-zinc-900/5'

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState | null, FormData>(sendContactMessage, null)
  const openedAtRef = useRef<HTMLInputElement>(null)
  const [honeypot, setHoneypot] = useState('')
  const [captcha, setCaptcha] = useState('')
  // Written straight into the hidden input: the server rejects instant (bot) submissions.
  useEffect(() => {
    if (openedAtRef.current) openedAtRef.current.value = String(Date.now())
  }, [])

  if (state?.ok) {
    return (
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
        <p className="mt-3 text-lg font-bold text-zinc-900">Mensaje enviado</p>
        <p className="mt-1 text-sm text-zinc-600">{state.message}</p>
      </div>
    )
  }

  const err = state?.errors ?? {}
  const v = state?.values ?? {}

  return (
    <form key={JSON.stringify(v)} action={action} className="relative space-y-4" noValidate>
      <Honeypot value={honeypot} onChange={setHoneypot} />
      <input ref={openedAtRef} type="hidden" name="openedAt" defaultValue="0" />
      <input type="hidden" name="captchaToken" value={captcha} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-zinc-700">Nombre</span>
          <input name="name" autoComplete="name" required defaultValue={v.name} className={input} placeholder="Tu nombre" />
          {err.name && <span className="mt-1 block text-xs text-red-600">{err.name}</span>}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-zinc-700">Email</span>
          <input name="email" type="email" autoComplete="email" required defaultValue={v.email} className={input} placeholder="tu@email.com" />
          {err.email && <span className="mt-1 block text-xs text-red-600">{err.email}</span>}
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-zinc-700">¿Sobre qué nos escribes?</span>
        <select name="topic" defaultValue={v.topic ?? 'negocio'} className={input}>
          {TOPICS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-zinc-700">Mensaje</span>
        <textarea name="message" rows={5} required defaultValue={v.message} className={input} placeholder="Cuéntanos en qué podemos ayudarte…" />
        {err.message && <span className="mt-1 block text-xs text-red-600">{err.message}</span>}
      </label>

      <Turnstile onToken={(t) => setCaptcha(t ?? '')} />

      {state && !state.ok && (
        <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{state.message}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-700 disabled:opacity-60 sm:w-auto"
      >
        <Send className="h-4 w-4" /> {pending ? 'Enviando…' : 'Enviar mensaje'}
      </button>
      <p className="text-xs text-zinc-500">
        Usaremos tus datos solo para responderte. Más información en la{' '}
        <a href="/legal/privacidad" className="underline">política de privacidad</a>.
      </p>
    </form>
  )
}
