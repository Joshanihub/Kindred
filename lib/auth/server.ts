import 'server-only'

import { createNeonAuth } from '@neon/auth/next/server'
import { errorLogger } from '@/lib/error-logger'

type AuthConfigurationKey = 'NEON_AUTH_BASE_URL' | 'NEON_AUTH_COOKIE_SECRET'

export class AuthConfigurationError extends Error {
  constructor(readonly setting: AuthConfigurationKey, message: string) {
    super(message)
    this.name = 'AuthConfigurationError'
  }
}

function requiredEnv(name: AuthConfigurationKey): string {
  const value = process.env[name]
  if (!value) {
    throw new AuthConfigurationError(name, `${name} is not configured.`)
  }
  return value
}

let authInstance: ReturnType<typeof createNeonAuth> | undefined

export function getAuth(): ReturnType<typeof createNeonAuth> {
  if (authInstance) return authInstance

  const baseUrl = requiredEnv('NEON_AUTH_BASE_URL')
  const cookieSecret = requiredEnv('NEON_AUTH_COOKIE_SECRET')
  if (cookieSecret.length < 32) {
    throw new AuthConfigurationError(
      'NEON_AUTH_COOKIE_SECRET',
      'NEON_AUTH_COOKIE_SECRET must contain at least 32 characters.',
    )
  }

  try {
    new URL(baseUrl)
  } catch {
    throw new AuthConfigurationError('NEON_AUTH_BASE_URL', 'NEON_AUTH_BASE_URL must be a valid URL.')
  }

  authInstance = createNeonAuth({
    baseUrl,
    cookies: {
      secret: cookieSecret,
      sessionDataTtl: 300,
    },
    logLevel: 'error',
  })

  return authInstance
}

type AuthRouteContext = { params: Promise<{ path: string[] }> }
type AuthMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'

export async function handleAuthRequest(
  method: AuthMethod,
  request: Request,
  context: AuthRouteContext,
): Promise<Response> {
  try {
    const handler = getAuth().handler()[method]
    return await handler(request, context)
  } catch (error) {
    if (!(error instanceof AuthConfigurationError)) throw error

    const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()
    errorLogger.logServerError(error, {
      endpoint: '/api/auth/[...path]',
      method,
      requestId,
      missingSetting: error.setting,
    })

    return Response.json(
      {
        error: 'Authentication is not configured on this deployment.',
        code: 'AUTH_CONFIGURATION_MISSING',
        statusCode: 503,
        requestId,
      },
      { status: 503, headers: { 'X-Request-Id': requestId } },
    )
  }
}
