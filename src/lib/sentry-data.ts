import type * as Sentry from '@sentry/nextjs'

type DataCollection = NonNullable<NonNullable<Parameters<typeof Sentry.init>[0]>['dataCollection']>

/**
 * What Sentry may collect. Errors only need the stack trace and the page;
 * nothing about customers (cookies, form bodies, emails in variables…).
 */
export const SENTRY_DATA_COLLECTION: DataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: ['user-agent', 'referer', 'accept-language'] }, response: false },
  httpBodies: [],
  urlQueryParams: true,
  databaseQueryData: false,
  stackFrameVariables: false,
}
