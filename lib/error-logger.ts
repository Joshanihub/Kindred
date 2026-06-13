/**
 * Centralized error logging with sensitive data sanitization.
 * Server logs get full details, client always gets generic messages.
 */

type ErrorContext = {
  userId?: string
  endpoint?: string
  method?: string
  statusCode?: number
  [key: string]: any
}

/**
 * Extract a readable message from any thrown value.
 * Supabase AuthApiError / PostgrestError store their message in
 * non-enumerable own properties, so plain JSON.stringify gives "{}".
 */
export function extractErrorMessage(err: unknown): string {
  if (!err) return 'Unknown error'
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  if (typeof err === 'object') {
    const obj = err as Record<string, unknown>
    const msg =
      obj.message ||
      obj.error_description ||
      obj.details ||
      obj.hint ||
      obj.code
    if (msg) return String(msg)
    // Use getOwnPropertyNames to capture non-enumerable fields
    try {
      const json = JSON.stringify(err, Object.getOwnPropertyNames(err))
      if (json && json !== '{}') return json
    } catch {
      // ignore circular refs
    }
  }
  return String(err)
}

class ErrorLogger {
  private isDev = process.env.NODE_ENV === 'development'

  /**
   * Log server-side error with full details.
   * Never expose database details, API keys, or paths to client.
   */
  logServerError(error: unknown, context: ErrorContext = {}) {
    const sanitized = this.sanitizeError(error, context)

    // In production, log with redacted details
    if (!this.isDev) {
      console.error('[API Error]', {
        message: sanitized.message,
        context: {
          userId: context.userId,
          endpoint: context.endpoint,
          method: context.method,
          statusCode: context.statusCode,
        },
        timestamp: new Date().toISOString(),
      })
    } else {
      // Development: log full error with extracted message
      console.error('[API Error - Dev]', sanitized.message, context)
    }
  }

  /**
   * Get user-safe error message to return in API response.
   * Never exposes internals.
   */
  getClientErrorMessage(error: unknown, statusCode = 500): string {
    if (statusCode === 400) return 'Invalid request'
    if (statusCode === 401) return 'Unauthorized'
    if (statusCode === 403) return 'Forbidden'
    if (statusCode === 404) return 'Not found'
    if (statusCode === 429) return 'Too many requests'
    return 'An error occurred processing your request'
  }

  private sanitizeError(error: unknown, context: ErrorContext) {
    const rawMessage = extractErrorMessage(error)
    // Remove paths and internals from error message
    const message = rawMessage
      .replace(/\/[a-zA-Z0-9_\-./]+\.(ts|js|tsx|jsx)/g, '[file]')
      .replace(/line \d+/g, '[line]')
      .replace(/column \d+/g, '[col]')

    return {
      message,
      stack: this.isDev && error instanceof Error ? error.stack : undefined,
    }
  }
}

export const errorLogger = new ErrorLogger()
