import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  compiler: {
    // Sentry is only used for errors: these flags tree-shake its performance
    // tracing and debug logging out of every bundle (Turbopack-compatible).
    define: { __SENTRY_TRACING__: false, __SENTRY_DEBUG__: false },
  },
  async headers() {
    return [
      {
        // The service worker must always be fresh so fixes reach installed apps.
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  // Source maps (readable stack traces) are uploaded only when the token is set.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  silent: !process.env.CI,
  // Browser reports go through tiqo.es so ad blockers don't drop them.
  tunnelRoute: "/monitoring",
  telemetry: false,
});
