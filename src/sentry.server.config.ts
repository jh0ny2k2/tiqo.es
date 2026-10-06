import * as Sentry from '@sentry/nextjs'
import { SENTRY_DATA_COLLECTION } from '@/lib/sentry-data'

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: process.env.NODE_ENV === 'production',
  // Netlify sets CONTEXT to production / deploy-preview / branch-deploy.
  environment: process.env.CONTEXT || process.env.NODE_ENV,
  dataCollection: SENTRY_DATA_COLLECTION,
  // Many failures are caught and logged (emails, Stripe, push…) so the user
  // flow continues; report those console.error calls too.
  integrations: [Sentry.captureConsoleIntegration({ levels: ['error'] })],
})
