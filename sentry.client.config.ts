import * as Sentry from '@sentry/react'

export function initClientSentry() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

  if (!dsn) {
    console.warn('[Sentry] NEXT_PUBLIC_SENTRY_DSN not configured, skipping Sentry initialization')
    return
  }

  Sentry.init({
    dsn,
    enabled: process.env.NODE_ENV === 'production',
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

    // Use replaysSessionSampleRate to under 10%. We recommend adjusting this to 100% when sampling is under 5%
    replaysSessionSampleRate: 0.1, // If the entire session is not sampled, use the below sample rate to sample sessions when sampling occurs.
    replaysOnErrorSampleRate: 1.0, // If you're not already sampling the entire session, change the sample rate to 100% when sampling sessions where errors occur.

    integrations: [
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
      new Sentry.Integrations.Replay(),
    ],

    // Ignore certain errors
    ignoreErrors: [
      'top.GLOBALS',
      'Non-Error promise rejection captured',
      'ResizeObserver loop limit exceeded',
      'Network request failed',
      'Failed to fetch',
    ],

    // Configure what gets sent to Sentry
    beforeSend(event, hint) {
      // Don't send network errors in development
      if (process.env.NODE_ENV === 'development') {
        if (hint.originalException?.message?.includes('Network')) {
          return null
        }
      }

      return event
    },
  })

  console.log('[Sentry] Client-side Sentry initialized')
}
