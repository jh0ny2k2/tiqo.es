import Link from 'next/link'
import { Scissors } from 'lucide-react'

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
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900">
              <Scissors className="h-4 w-4 text-white" />
            </div>
            <span className="text-xl font-bold text-zinc-900">Tiqo</span>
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
