import * as Sentry from '@sentry/nextjs'

export interface ErrorContext {
  userId?: string
  letterId?: string
  route?: string
  action?: string
  [key: string]: any
}

/**
 * Capture an error with Sentry and return a user-friendly message
 */
export function captureError(
  error: Error | unknown,
  context?: ErrorContext,
  userMessage?: string
) {
  const errorObj = error instanceof Error ? error : new Error(String(error))

  // Add context to the error
  if (context) {
    Sentry.setContext('error_context', context)
  }

  // Capture the exception
  Sentry.captureException(errorObj, {
    tags: {
      error_type: 'application_error',
      environment: process.env.NODE_ENV || 'unknown',
    },
  })

  console.error('[Error]', {
    message: errorObj.message,
    stack: errorObj.stack,
    context,
  })

  return userMessage || 'An unexpected error occurred. Please try again later.'
}

/**
 * Capture a message with Sentry
 */
export function captureMessage(
  message: string,
  level: 'fatal' | 'error' | 'warning' | 'info' | 'debug' = 'info',
  context?: ErrorContext
) {
  if (context) {
    Sentry.setContext('message_context', context)
  }

  Sentry.captureMessage(message, level)
  console.log(`[${level.toUpperCase()}]`, message, context)
}

/**
 * Set user context for Sentry
 */
export function setSentryUser(userId: string, email?: string, role?: string) {
  Sentry.setUser({
    id: userId,
    email: email || 'unknown',
    username: role || 'unknown',
  })
}

/**
 * Clear user context from Sentry
 */
export function clearSentryUser() {
  Sentry.setUser(null)
}

/**
 * Wrap an async function with Sentry error capturing
 */
export function withSentryCapture<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  context?: ErrorContext
): T {
  return (async (...args: any[]) => {
    try {
      return await fn(...args)
    } catch (error) {
      captureError(error, context)
      throw error
    }
  }) as T
}

/**
 * Create a Sentry breadcrumb for tracking user actions
 */
export function addBreadcrumb(
  message: string,
  category: string,
  level: 'fatal' | 'error' | 'warning' | 'info' | 'debug' = 'info',
  data?: Record<string, any>
) {
  Sentry.captureMessage(message, level)

  Sentry.addBreadcrumb({
    message,
    category,
    level,
    data: data || {},
    timestamp: Date.now() / 1000,
  })
}

/**
 * Create a transaction for performance monitoring
 */
export function startTransaction(
  name: string,
  op: string = 'http.server'
): Sentry.Transaction | null {
  if (!process.env.SENTRY_DSN) {
    return null
  }

  return Sentry.startTransaction({
    name,
    op,
  })
}

/**
 * Get the current Sentry transaction (if in a transaction)
 */
export function getCurrentTransaction(): Sentry.Transaction | undefined {
  return Sentry.getCurrentHub().getTransaction()
}
