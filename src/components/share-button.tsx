'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Share2, Link2, Check, QrCode, Download, Mail, ArrowLeft } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { cn } from '@/lib/utils'

interface Props {
  url: string
  title: string
  /** Used for the downloaded QR file name. */
  slug: string
  className?: string
  label?: string
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.28.17-1.41-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.47 9.47 0 0 1-4.83-1.32l-.35-.21-3.59.94.96-3.5-.23-.36a9.46 9.46 0 0 1-1.45-5.04c0-5.23 4.26-9.49 9.5-9.49 2.54 0 4.92.99 6.71 2.79a9.43 9.43 0 0 1 2.78 6.71c0 5.24-4.26 9.48-9.49 9.48zm8.08-17.57A11.35 11.35 0 0 0 12.04.6C5.74.6.62 5.72.62 12.02c0 2.01.53 3.98 1.53 5.71L.53 23.4l5.81-1.52a11.4 11.4 0 0 0 5.69 1.45h.01c6.3 0 11.42-5.12 11.42-11.42 0-3.05-1.19-5.92-3.34-8.08z" />
    </svg>
  )
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07z" />
    </svg>
  )
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64z" />
    </svg>
  )
}

export function ShareButton({ url, title, slug, className, label = 'Compartir' }: Props) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'options' | 'qr'>('options')
  const [copied, setCopied] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const [canNativeShare, setCanNativeShare] = useState(false)

  const text = `Reserva tu cita en ${title}`

  useEffect(() => {
    // Feature detection must run on the client only (no navigator on the server).
    const t = setTimeout(() => setCanNativeShare(typeof navigator !== 'undefined' && 'share' in navigator), 0)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (view !== 'qr' || qr) return
    QRCode.toDataURL(url, { width: 640, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#18181b', light: '#ffffff' } })
      .then(setQr)
      .catch((err) => console.error('QR generation failed', err))
  }, [view, qr, url])

  const close = () => {
    setOpen(false)
    setView('options')
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copia el enlace:', url)
    }
  }

  const nativeShare = async () => {
    try {
      await navigator.share({ title, text, url })
    } catch {
      // Cancelled by the user: nothing to do.
    }
  }

  const enc = encodeURIComponent
  const links = [
    { label: 'WhatsApp', href: `https://wa.me/?text=${enc(`${text}: ${url}`)}`, icon: WhatsAppIcon, color: 'bg-[#25D366] text-white' },
    { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, icon: FacebookIcon, color: 'bg-[#1877F2] text-white' },
    { label: 'X', href: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`, icon: XIcon, color: 'bg-zinc-900 text-white' },
    { label: 'Email', href: `mailto:?subject=${enc(text)}&body=${enc(`${text}:\n${url}`)}`, icon: Mail, color: 'bg-zinc-100 text-zinc-700' },
  ]

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50',
          className,
        )}
      >
        <Share2 className="h-4 w-4" />
        {label}
      </button>

      <Modal open={open} onClose={close} title={view === 'qr' ? 'Código QR' : `Compartir ${title}`} size="sm">
        {view === 'options' ? (
          <div className="space-y-5">
            {canNativeShare && (
              <button
                type="button"
                onClick={nativeShare}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 py-3 text-sm font-semibold text-white hover:bg-zinc-700"
              >
                <Share2 className="h-4 w-4" /> Compartir desde el móvil
              </button>
            )}

            <div className="grid grid-cols-4 gap-2">
              {links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
                >
                  <span className={cn('flex h-11 w-11 items-center justify-center rounded-full', l.color)}>
                    <l.icon className="h-5 w-5" />
                  </span>
                  {l.label}
                </a>
              ))}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-zinc-200 p-1.5 pl-3">
              <Link2 className="h-4 w-4 shrink-0 text-zinc-500" />
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-700">{url.replace(/^https?:\/\//, '')}</span>
              <button
                type="button"
                onClick={copy}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  copied ? 'bg-emerald-600 text-white' : 'bg-zinc-900 text-white hover:bg-zinc-700',
                )}
              >
                {copied ? <><Check className="h-3.5 w-3.5" /> Copiado</> : 'Copiar'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setView('qr')}
              className="flex w-full items-center gap-3 rounded-xl border border-zinc-200 p-3 text-left hover:border-zinc-300 hover:bg-zinc-50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <QrCode className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-zinc-900">Código QR</span>
                <span className="block text-xs text-zinc-500">Para imprimir y poner en el local: lo escanean y reservan</span>
              </span>
            </button>
          </div>
        ) : (
          <div className="text-center">
            <div className="mx-auto flex aspect-square w-full max-w-[260px] items-center justify-center rounded-2xl border border-zinc-100 bg-white p-3">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt={`Código QR para reservar en ${title}`} className="h-full w-full" />
              ) : (
                <div className="h-full w-full animate-pulse rounded-xl bg-zinc-100" />
              )}
            </div>
            <p className="mt-3 text-sm font-semibold text-zinc-900">{title}</p>
            <p className="text-xs text-zinc-500">Escanea con la cámara del móvil para reservar</p>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setView('options')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <ArrowLeft className="h-4 w-4" /> Volver
              </button>
              <a
                href={qr ?? undefined}
                download={`qr-${slug}.png`}
                aria-disabled={!qr}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-900 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700',
                  !qr && 'pointer-events-none opacity-50',
                )}
              >
                <Download className="h-4 w-4" /> Descargar
              </a>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
