import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#18181b', position: 'relative' }}>
        <svg width="98" height="98" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="6" cy="6" r="3" />
          <path d="M8.12 8.12 12 12" />
          <path d="M20 4 8.12 15.88" />
          <circle cx="6" cy="18" r="3" />
          <path d="M14.8 14.8 20 20" />
        </svg>
        {/* Amber "booking" dot, inside iOS's rounded-corner safe area. */}
        <div style={{ position: 'absolute', top: 27, right: 27, width: 26, height: 26, borderRadius: 13, background: '#f59e0b' }} />
      </div>
    ),
    size,
  )
}
