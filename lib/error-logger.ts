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
      // Development: log full error
      console.error('[API Error - Dev]', error, context)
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
    if (error instanceof Error) {
      // Remove paths and internals from error message
      let message = error.message
        .replace(/\/[a-zA-Z0-9_\-./]+\.(ts|js|tsx|jsx)/g, '[file]')
        .replace(/line \d+/g, '[line]')
        .replace(/column \d+/g, '[col]')

      return {
        message,
        name: error.name,
        stack: this.isDev ? error.stack : undefined,
      }
    }

    return {
      message: String(error),
    }
  }
}

export const errorLogger = new ErrorLogger()
