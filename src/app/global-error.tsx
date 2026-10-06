'use client'

import { useEffect } from 'react'

// Replaces the root layout when it crashes, so it can't use globals.css.
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    void import('@/lib/sentry-client').then((m) => m.reportError(error))
  }, [error])

  return (
    <html lang="es">
      <body style={{ margin: 0, fontFamily: '-apple-system, Segoe UI, Roboto, sans-serif', background: '#fafafa', color: '#18181b' }}>
        <title>Algo ha fallado · Tiqo</title>
        <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ maxWidth: 360, textAlign: 'center' }}>
            <h1 style={{ fontSize: 20, margin: 0 }}>Algo ha fallado</h1>
            <p style={{ fontSize: 14, color: '#71717a', marginTop: 8 }}>
              Ya nos ha llegado el aviso y lo revisaremos. Prueba otra vez en unos segundos.
            </p>
            <button
              type="button"
              onClick={() => retry()}
              style={{ marginTop: 20, background: '#18181b', color: '#fff', border: 0, borderRadius: 12, padding: '10px 18px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              Reintentar
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
