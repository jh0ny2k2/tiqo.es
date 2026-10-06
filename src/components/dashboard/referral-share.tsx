'use client'

import { useState } from 'react'
import { Check, Copy, Mail } from 'lucide-react'

export function ReferralShare({ url, businessName }: { url: string; businessName: string }) {
  const [copied, setCopied] = useState(false)
  const message = `Uso Tiqo para las reservas de ${businessName} y me va genial: los clientes reservan solos y les llegan recordatorios. Con mi enlace tienes 2 meses gratis: ${url}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copia tu enlace:', url)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-1.5 pl-3">
        <span className="min-w-0 flex-1 truncate font-mono text-sm text-zinc-800">{url.replace(/^https?:\/\//, '')}</span>
        <button
          type="button"
          onClick={copy}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${copied ? 'bg-emerald-600' : 'bg-zinc-900 hover:bg-zinc-700'}`}
        >
          {copied ? <><Check className="h-3.5 w-3.5" /> Copiado</> : <><Copy className="h-3.5 w-3.5" /> Copiar</>}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          Enviar por WhatsApp
        </a>
        <a
          href={`mailto:?subject=${encodeURIComponent('Te paso Tiqo: 2 meses gratis')}&body=${encodeURIComponent(message)}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
        >
          <Mail className="h-4 w-4" /> Por email
        </a>
      </div>
    </div>
  )
}
