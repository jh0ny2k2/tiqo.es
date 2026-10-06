import { ImageResponse } from 'next/og'

// App icons for the web app manifest, generated once at build time.
// "maskable" keeps the logo inside the safe zone so Android can crop it to any shape.
const VARIANTS = {
  '192': { size: 192, maskable: false },
  '512': { size: 512, maskable: false },
  'maskable-512': { size: 512, maskable: true },
  'badge-96': { size: 96, maskable: false },
} as const

type Variant = keyof typeof VARIANTS

export const dynamicParams = false

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }))
}

export async function GET(_request: Request, { params }: RouteContext<'/pwa-icon/[variant]'>) {
  const { variant } = await params
  const { size, maskable } = VARIANTS[variant as Variant]

  // Android's status-bar badge must be a white silhouette on transparent.
  if (variant === 'badge-96') {
    return new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Scissors size={72} />
        </div>
      ),
      { width: size, height: size },
    )
  }

  const logo = Math.round(size * (maskable ? 0.42 : 0.54))
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#18181b', position: 'relative',
        }}
      >
        <Scissors size={logo} />
        <div
          style={{
            position: 'absolute',
            top: Math.round(size * (maskable ? 0.22 : 0.15)),
            right: Math.round(size * (maskable ? 0.22 : 0.15)),
            width: Math.round(size * 0.12),
            height: Math.round(size * 0.12),
            borderRadius: '50%',
            background: '#f59e0b',
          }}
        />
      </div>
    ),
    { width: size, height: size },
  )
}

function Scissors({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="6" r="3" />
      <path d="M8.12 8.12 12 12" />
      <path d="M20 4 8.12 15.88" />
      <circle cx="6" cy="18" r="3" />
      <path d="M14.8 14.8 20 20" />
    </svg>
  )
}
