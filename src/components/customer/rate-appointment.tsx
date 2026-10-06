'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Star } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { ReviewForm } from '@/components/reviews/review-form'
import { submitMyReview } from '@/app/mi-cuenta/citas/actions'

interface Props {
  appointmentId: string
  businessName: string
  /** Rating already given, if any. */
  rating: number | null
}

export function RateAppointment({ appointmentId, businessName, rating }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  if (rating) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
        Tu valoración:
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={`h-3.5 w-3.5 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'}`} />
        ))}
      </span>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
      >
        <Star className="h-3.5 w-3.5" /> Valorar
      </button>
      <Modal
        open={open}
        onClose={() => { setOpen(false); router.refresh() }}
        title={`¿Qué tal en ${businessName}?`}
        description="Se publicará con tu nombre y la inicial de tu apellido."
        size="sm"
      >
        <ReviewForm compact onSubmit={(r, c) => submitMyReview(appointmentId, r, c)} />
      </Modal>
    </>
  )
}
