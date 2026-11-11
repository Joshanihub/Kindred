import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createNeonAuth: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('server-only', () => ({}))

vi.mock('@neon/auth/next/server', () => ({
  createNeonAuth: mocks.createNeonAuth,
}))

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

const originalBaseUrl = process.env.NEON_AUTH_BASE_URL
const originalCookieSecret = process.env.NEON_AUTH_COOKIE_SECRET

describe('Neon Auth runtime configuration', () => {
  beforeEach(() => {
    delete process.env.NEON_AUTH_BASE_URL
    delete process.env.NEON_AUTH_COOKIE_SECRET
    vi.clearAllMocks()
    vi.resetModules()
  })

  afterEach(() => {
    if (originalBaseUrl === undefined) delete process.env.NEON_AUTH_BASE_URL
    else process.env.NEON_AUTH_BASE_URL = originalBaseUrl
    if (originalCookieSecret === undefined) delete process.env.NEON_AUTH_COOKIE_SECRET
    else process.env.NEON_AUTH_COOKIE_SECRET = originalCookieSecret
  })

  it('imports without auth environment variables and validates on use', async () => {
    const auth = await import('@/lib/auth/server')

    expect(() => auth.getAuth()).toThrow(auth.AuthConfigurationError)
    expect(mocks.createNeonAuth).not.toHaveBeenCalled()
  })

  it('returns a safe service-unavailable response when auth is not configured', async () => {
    const auth = await import('@/lib/auth/server')
    const request = new Request('http://localhost/api/auth/get-session')
    const response = await auth.handleAuthRequest('GET', request, {
      params: Promise.resolve({ path: ['get-session'] }),
    })

    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({
      error: 'Authentication is not configured on this deployment.',
      code: 'AUTH_CONFIGURATION_MISSING',
      statusCode: 503,
    })
    expect(mocks.logServerError).toHaveBeenCalledOnce()
  })
})
