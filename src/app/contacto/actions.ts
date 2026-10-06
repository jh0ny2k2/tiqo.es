'use server'

import { headers } from 'next/headers'
import { z } from 'zod'
import { LEGAL } from '@/lib/legal'
import { isEmailConfigured, sendEmail, simpleEmailHtml } from '@/lib/notifications'
import { verifyTurnstile } from '@/lib/turnstile'
import { clientIp, rateLimit } from '@/lib/rate-limit'

const schema = z.object({
  name: z.string().trim().min(2, 'Escribe tu nombre').max(100),
  email: z.string().trim().email('Email no válido').max(200),
  topic: z.enum(['negocio', 'cliente', 'soporte', 'otro']),
  message: z.string().trim().min(10, 'Cuéntanos un poco más (mínimo 10 caracteres)').max(4000),
  company_website: z.string().optional(), // honeypot
  openedAt: z.coerce.number(),
  captchaToken: z.string().optional(),
})

const TOPICS: Record<string, string> = {
  negocio: 'Quiero usar Tiqo en mi negocio',
  cliente: 'Soy cliente de una barbería',
  soporte: 'Ayuda con mi cuenta',
  otro: 'Otro',
}

export interface ContactState {
  ok: boolean
  message: string
  errors?: Partial<Record<'name' | 'email' | 'topic' | 'message', string>>
  /** Echoed back on errors so the form can be refilled (React resets it after submit). */
  values?: Partial<Record<'name' | 'email' | 'topic' | 'message', string>>
}

export async function sendContactMessage(_prev: ContactState | null, formData: FormData): Promise<ContactState> {
  const values = {
    name: String(formData.get('name') ?? ''),
    email: String(formData.get('email') ?? ''),
    topic: String(formData.get('topic') ?? 'negocio'),
    message: String(formData.get('message') ?? ''),
  }
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    const errors: ContactState['errors'] = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof NonNullable<ContactState['errors']>
      if (key && !errors[key]) errors[key] = issue.message
    }
    return { ok: false, message: 'Revisa los campos marcados.', errors, values }
  }
  const d = parsed.data

  // Bots: filled the hidden field or submitted instantly. Pretend success.
  if (d.company_website || Date.now() - d.openedAt < 3000) {
    return { ok: true, message: '¡Gracias! Te responderemos lo antes posible.' }
  }

  const ip = clientIp(await headers())
  const limit = await rateLimit([{ bucket: `contact:${ip}`, limit: 5, window: 3600 }])
  if (!limit.allowed) {
    return { ok: false, message: `Has enviado varios mensajes seguidos. Espera un rato o escríbenos a ${LEGAL.email}.`, values }
  }

  if (!(await verifyTurnstile(d.captchaToken, ip === 'unknown' ? null : ip))) {
    return { ok: false, message: 'No hemos podido verificar que no eres un robot. Inténtalo de nuevo.', values }
  }

  if (!isEmailConfigured()) {
    return { ok: false, message: `Ahora mismo no podemos enviar el formulario. Escríbenos a ${LEGAL.email}.`, values }
  }

  const sent = await sendEmail(
    LEGAL.email,
    `[Contacto web] ${TOPICS[d.topic]} — ${d.name}`,
    simpleEmailHtml({
      label: `Nuevo mensaje · ${TOPICS[d.topic]}`,
      title: d.name,
      body: `${d.message}\n\n— ${d.name} <${d.email}>`,
      ctaUrl: `mailto:${d.email}`,
      ctaLabel: 'Responder',
      footer: 'Enviado desde el formulario de contacto de la web. Puedes responder directamente a este email.',
    }),
    d.email,
  )

  return sent
    ? { ok: true, message: '¡Gracias! Hemos recibido tu mensaje y te responderemos lo antes posible.' }
    : { ok: false, message: `No se pudo enviar. Escríbenos directamente a ${LEGAL.email}.`, values }
}
