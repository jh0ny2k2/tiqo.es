import { CheckCheck } from 'lucide-react'

/** "Confirmada por el cliente" (answered the WhatsApp/SMS reminder). */
export function CustomerConfirmed({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title="El cliente ha confirmado que viene (respondió al recordatorio)"
      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
    >
      <CheckCheck className="h-3 w-3" />
      {compact ? 'Confirmó' : 'Confirmada por el cliente'}
    </span>
  )
}
