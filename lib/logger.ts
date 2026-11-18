/**
 * Structured, production-safe logger for ACCORD.
 * Outputs JSON log lines — compatible with Datadog, CloudWatch, and Legacy integration log drains.
 *
 * Rules:
 * - NEVER log passwords, tokens, API keys, or encrypted data
 * - Always include requestId when available
 * - Always include userId when available
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogEntry {
  level: LogLevel
  message: string
  timestamp: string
  requestId?: string
  userId?: string
  endpoint?: string
  method?: string
  durationMs?: number
  statusCode?: number
  errorCode?: string
  [key: string]: unknown
}

const IS_PROD = process.env.NODE_ENV === 'production'

function log(entry: LogEntry) {
  const line = JSON.stringify(entry)
  if (entry.level === 'error') {
    console.error(line)
  } else if (entry.level === 'warn') {
    console.warn(line)
  } else {
    console.log(line)
  }
}

export const logger = {
  debug(message: string, meta: Omit<LogEntry, 'level' | 'message' | 'timestamp'> = {}) {
    if (IS_PROD) return // Suppress debug in production
    log({ level: 'debug', message, timestamp: new Date().toISOString(), ...meta })
  },

  info(message: string, meta: Omit<LogEntry, 'level' | 'message' | 'timestamp'> = {}) {
    log({ level: 'info', message, timestamp: new Date().toISOString(), ...meta })
  },

  warn(message: string, meta: Omit<LogEntry, 'level' | 'message' | 'timestamp'> = {}) {
    log({ level: 'warn', message, timestamp: new Date().toISOString(), ...meta })
  },

  error(message: string, error: unknown, meta: Omit<LogEntry, 'level' | 'message' | 'timestamp'> = {}) {
    const errorMeta: Record<string, unknown> = {}
    if (error instanceof Error) {
      errorMeta.errorName = error.name
      errorMeta.errorMessage = error.message
      // Only include stack trace in non-production
      if (!IS_PROD) errorMeta.stack = error.stack
    } else {
      errorMeta.errorRaw = String(error)
    }
    log({ level: 'error', message, timestamp: new Date().toISOString(), ...errorMeta, ...meta })
  },

  /**
   * Log an incoming API request.
   * Call at the start of every route handler.
   */
  apiRequest(meta: {
    requestId: string
    endpoint: string
    method: string
    userId?: string
    rlsEnforced: boolean
  }) {
    log({
      level: 'info',
      message: 'API request received',
      timestamp: new Date().toISOString(),
      ...meta,
    })
  },

  /**
   * Log an API response with duration.
   * Call at the end of every route handler with start time.
   */
  apiResponse(meta: {
    requestId: string
    endpoint: string
    method: string
    statusCode: number
    durationMs: number
    userId?: string
  }) {
    const level: LogLevel = meta.statusCode >= 500 ? 'error' : meta.statusCode >= 400 ? 'warn' : 'info'
    log({
      level,
      message: 'API response sent',
      timestamp: new Date().toISOString(),
      ...meta,
    })
  },
}
