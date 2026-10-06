import Link from 'next/link'
import { Logo } from '@/components/brand/logo'

export function AuthShell({ title, subtitle, children, footer }: {
  title: string
  subtitle?: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Link href="/" className="mb-6 inline-flex items-center gap-2">
            <Logo size="md" />
          </Link>
          <h1 className="text-2xl font-bold text-zinc-900">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-zinc-500">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">{children}</div>
        {footer && <div className="mt-5 text-center text-sm text-zinc-500">{footer}</div>}
      </div>
    </div>
  )
}
