import { cn } from '@/lib/utils'

/**
 * Tiqo brand. The mark: scissors on a dark rounded square with the amber
 * "booking" dot. The wordmark: "tiqo" whose i-dot is that same amber dot.
 * Keep in sync with src/app/icon.svg, apple-icon.tsx and pwa-icon.
 */
export const BRAND = { ink: '#18181b', accent: '#f59e0b' } as const

/** Scissors glyph (24×24 grid), shared by the mark and the generated icons. */
export function ScissorsGlyph({ size, color = '#fff', strokeWidth = 2.4 }: { size: number; color?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="6" cy="6" r="3" />
      <path d="M8.12 8.12 12 12" />
      <path d="M20 4 8.12 15.88" />
      <circle cx="6" cy="18" r="3" />
      <path d="M14.8 14.8 20 20" />
    </svg>
  )
}

const MARK_SIZES = { xs: 24, sm: 28, md: 32, lg: 40, xl: 56 } as const
type Size = keyof typeof MARK_SIZES

/** Square app icon. */
export function LogoMark({ size = 'sm', className, light = false }: { size?: Size; className?: string; light?: boolean }) {
  const px = MARK_SIZES[size]
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center',
        // On dark backgrounds the square gets a lighter tone so it doesn't vanish.
        light ? 'bg-zinc-800 ring-1 ring-white/15' : 'bg-zinc-900',
        className,
      )}
      style={{ width: px, height: px, borderRadius: Math.round(px * 0.28) }}
      aria-hidden
    >
      <ScissorsGlyph size={Math.round(px * 0.54)} />
      <span
        className="absolute rounded-full"
        style={{
          background: BRAND.accent,
          width: Math.max(4, Math.round(px * 0.17)),
          height: Math.max(4, Math.round(px * 0.17)),
          top: Math.round(px * 0.12),
          right: Math.round(px * 0.12),
        }}
      />
    </span>
  )
}

const WORD_SIZES: Record<Size, string> = {
  xs: 'text-base',
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
  xl: 'text-4xl',
}

/** "tiqo" with the amber i-dot. */
export function Wordmark({ size = 'sm', className, light = false }: { size?: Size; className?: string; light?: boolean }) {
  return (
    <span
      className={cn('inline-flex items-baseline font-extrabold leading-none tracking-[-0.04em]', WORD_SIZES[size], light ? 'text-white' : 'text-zinc-900', className)}
    >
      t
      <span className="relative inline-block">
        {/* Dotless i + our own dot, so the dot can be the brand amber. */}
        ı
        <span
          className="absolute left-1/2 -translate-x-1/2 rounded-full"
          style={{ background: BRAND.accent, width: '0.2em', height: '0.2em', top: '0.1em' }}
        />
      </span>
      qo
    </span>
  )
}

/** Mark + wordmark, for headers. */
export function Logo({ size = 'sm', className, light = false }: { size?: Size; className?: string; light?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)} aria-label="Tiqo" role="img">
      <LogoMark size={size} light={light} />
      <Wordmark size={size} light={light} />
    </span>
  )
}
