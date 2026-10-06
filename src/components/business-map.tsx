'use client'

import { useState } from 'react'
import { Map, Navigation } from 'lucide-react'

/**
 * "Cómo llegar" + an embedded Google map that only loads on demand: Google
 * sets its own cookies, so nothing is requested until the visitor asks for it.
 */
export function BusinessMap({ address, name }: { address: string; name: string }) {
  const [show, setShow] = useState(false)
  const q = encodeURIComponent(`${name}, ${address}`)

  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${q}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
        >
          <Navigation className="h-3.5 w-3.5" /> Cómo llegar
        </a>
        {!show && (
          <button
            type="button"
            onClick={() => setShow(true)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Map className="h-3.5 w-3.5" /> Ver mapa
          </button>
        )}
      </div>
      {show && (
        <div className="overflow-hidden rounded-xl border border-zinc-100">
          <iframe
            title={`Mapa de ${name}`}
            src={`https://www.google.com/maps?q=${q}&output=embed`}
            className="block aspect-[4/3] w-full"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      )}
      {show && <p className="text-[11px] text-zinc-400">Mapa de Google Maps. Al mostrarlo, Google puede usar sus propias cookies.</p>}
    </div>
  )
}
