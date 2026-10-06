import { ImageResponse } from 'next/og'

export const alt = 'Tiqo — Reservas online y agenda para barberías'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: 72, background: 'linear-gradient(135deg, #09090b 0%, #27272a 100%)', color: '#ffffff', fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ position: 'relative', width: 72, height: 72, borderRadius: 20, background: '#18181b', border: '2px solid rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="39" height="39" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="6" cy="6" r="3" />
              <path d="M8.12 8.12 12 12" />
              <path d="M20 4 8.12 15.88" />
              <circle cx="6" cy="18" r="3" />
              <path d="M14.8 14.8 20 20" />
            </svg>
            <div style={{ position: 'absolute', top: 8, right: 8, width: 12, height: 12, borderRadius: 6, background: '#f59e0b' }} />
          </div>
          {/* Wordmark "tiqo" with the amber i-dot (dotless ı + our dot). */}
          <div style={{ display: 'flex', alignItems: 'flex-end', fontSize: 56, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }}>
            <span>t</span>
            <div style={{ display: 'flex', position: 'relative' }}>
              <span>ı</span>
              <div style={{ position: 'absolute', top: 6, left: '50%', marginLeft: -6, width: 12, height: 12, borderRadius: 6, background: '#f59e0b' }} />
            </div>
            <span>qo</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 76, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2 }}>La agenda de tu barbería,</div>
          <div style={{ fontSize: 76, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2, color: '#f59e0b' }}>llena y en orden.</div>
          <div style={{ marginTop: 28, fontSize: 30, color: '#a1a1aa' }}>
            Reservas online 24 h · recordatorios · tu equipo con su propia agenda
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, fontSize: 24 }}>
          {['30 días gratis', 'Sin tarjeta', 'Sin permanencia'].map((t) => (
            <div key={t} style={{ display: 'flex', padding: '10px 20px', borderRadius: 999, background: 'rgba(255,255,255,0.1)', color: '#e4e4e7' }}>
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  )
}
