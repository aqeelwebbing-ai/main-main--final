import * as Sentry from '@sentry/nextjs'

export function initServerSentry() {
  const dsn = process.env.SENTRY_DSN

  if (!dsn) {
    console.warn('[Sentry] SENTRY_DSN not configured, skipping Sentry initialization')
    return
  }

  Sentry.init({
    dsn,
    enabled: process.env.NODE_ENV === 'production',
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    serverName: process.env.VERCEL_URL || 'local',

    // Performance monitoring
    integrations: [
      new Sentry.Integrations.Http({ tracing: true }),
      new Sentry.Integrations.OnUncaughtException(),
      new Sentry.Integrations.OnUnhandledRejection(),
    ],

    // Ignore certain errors
    ignoreErrors: [
      'top.GLOBALS',
      'Non-Error promise rejection captured',
      'ResizeObserver loop limit exceeded',
    ],

    // Configure what gets sent to Sentry
    beforeSend(event, hint) {
      // Don't send health check errors
      if (event.request?.url?.includes('/api/health')) {
        return null
      }

      // Filter out development errors in production
      if (process.env.NODE_ENV === 'production') {
        // Only send errors and transactions
        if (event.level === 'debug' || event.level === 'info') {
          return null
        }
      }

      return event
    },
  })

  console.log('[Sentry] Server-side Sentry initialized')
}
