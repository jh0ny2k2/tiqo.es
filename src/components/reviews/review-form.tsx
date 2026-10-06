'use client'

import { useState, useTransition } from 'react'
import { Star, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const LABELS = ['Mal', 'Regular', 'Bien', 'Muy bien', '¡Genial!']

interface Props {
  initialRating?: number
  /** Returns an error message, or null when saved. */
  onSubmit: (rating: number, comment: string) => Promise<string | null>
  /** Shown after saving (e.g. a link back to the business). */
  done?: React.ReactNode
  compact?: boolean
}

export function StarInput({ value, onChange, size = 'lg' }: { value: number; onChange: (n: number) => void; size?: 'lg' | 'md' }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Valoración">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} estrella${n > 1 ? 's' : ''}: ${LABELS[n - 1]}`}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
          className="rounded-lg p-0.5 transition-transform hover:scale-110"
        >
          <Star className={cn(size === 'lg' ? 'h-10 w-10' : 'h-7 w-7', n <= shown ? 'fill-amber-400 text-amber-400' : 'text-zinc-200')} />
        </button>
      ))}
    </div>
  )
}

export function ReviewForm({ initialRating = 0, onSubmit, done, compact }: Props) {
  const [rating, setRating] = useState(initialRating)
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  const submit = () => startTransition(async () => {
    setError(null)
    if (!rating) return setError('Elige de 1 a 5 estrellas.')
    const err = await onSubmit(rating, comment)
    if (err) return setError(err)
    setSaved(true)
  })

  if (saved) {
    return (
      <div className={cn('text-center', compact ? 'py-2' : 'py-4')}>
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <p className="mt-3 text-lg font-bold text-zinc-900">¡Gracias por tu opinión!</p>
        <p className="mt-1 text-sm text-zinc-500">Ayuda a otros clientes y al negocio a mejorar.</p>
        {done && <div className="mt-5">{done}</div>}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className={cn('flex flex-col items-center', compact && 'items-start')}>
        <StarInput value={rating} onChange={setRating} size={compact ? 'md' : 'lg'} />
        <p className="mt-1.5 h-5 text-sm font-medium text-zinc-600">{rating ? LABELS[rating - 1] : ''}</p>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-zinc-700">
          Cuéntanos algo más <span className="font-normal text-zinc-500">(opcional)</span>
        </span>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={1000}
          rows={compact ? 3 : 4}
          placeholder="¿Qué te gustó? ¿Qué mejorarías?"
          className="w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none"
        />
      </label>

      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}

      <Button type="button" onClick={submit} loading={pending} className="w-full">Publicar opinión</Button>
    </div>
  )
}
