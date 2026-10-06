import * as Sentry from '@sentry/nextjs'
import { SENTRY_DATA_COLLECTION } from '@/lib/sentry-data'

// Errors in the browser. No session replay: it would record customers'
// screens (personal data). Loaded lazily from instrumentation-client.ts.
export function initSentry() {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    enabled: process.env.NODE_ENV === 'production',
    dataCollection: SENTRY_DATA_COLLECTION,
    ignoreErrors: [
      // Flaky mobile networks and browser extensions, not bugs in Tiqo.
      'Failed to fetch',
      'Load failed',
      'NetworkError when attempting to fetch resource.',
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications.',
      'AbortError',
    ],
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-web-extension:\/\//],
  })
}

/** For error boundaries: report without bundling Sentry into every page. */
export function reportError(error: unknown) {
  Sentry.captureException(error)
}
