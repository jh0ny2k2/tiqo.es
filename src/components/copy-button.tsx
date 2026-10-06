'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

/** Small "Copiar" button with a 2 s "Copiado" confirmation. */
export function CopyButton({ text, label = 'Copiar' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copia el enlace:', text)
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${copied ? 'bg-emerald-600' : 'bg-zinc-900 hover:bg-zinc-700'}`}
    >
      {copied ? <><Check className="h-3.5 w-3.5" /> Copiado</> : <><Copy className="h-3.5 w-3.5" /> {label}</>}
    </button>
  )
}
