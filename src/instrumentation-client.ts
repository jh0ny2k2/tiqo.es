// Sentry (browser errors) is ~95 KB: load it once the page is idle instead of
// in the critical path, so it never delays the first render. Without a DSN
// (e.g. locally) nothing is loaded at all.
if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_SENTRY_DSN) {
  const start = () => { void import('@/lib/sentry-client').then((m) => m.initSentry()) }
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 4000 })
  else setTimeout(start, 2000)
}
