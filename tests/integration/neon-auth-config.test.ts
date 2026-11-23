import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('better-auth', () => ({ betterAuth: vi.fn() }))
vi.mock('better-auth/next-js', () => ({
  nextCookies: vi.fn(() => ({})),
  toNextJsHandler: vi.fn(() => ({
    GET: vi.fn(async () => new Response()),
    POST: vi.fn(async () => new Response()),
  })),
}))
vi.mock('pg', () => ({ Pool: vi.fn() }))

const originalDatabaseUrl = process.env.DATABASE_URL
const originalSecret = process.env.BETTER_AUTH_SECRET

describe('Neon Auth runtime configuration', () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL
    delete process.env.BETTER_AUTH_SECRET
    vi.resetModules()
  })

  afterEach(() => {
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = originalDatabaseUrl
    if (originalSecret === undefined) delete process.env.BETTER_AUTH_SECRET
    else process.env.BETTER_AUTH_SECRET = originalSecret
  })

  it('imports without auth environment variables and validates on use', async () => {
    const auth = await import('@/lib/auth/server')

    expect(() => auth.getAuth()).toThrow(auth.AuthConfigurationError)
  })

  it('defers auth configuration validation until the route handles a request', async () => {
    process.env.DATABASE_URL = 'postgresql://localhost/test'
    const route = await import('@/app/api/auth/[...path]/route')

    await expect(route.GET(new Request('http://localhost/api/auth/get-session')))
      .rejects.toThrow('BETTER_AUTH_SECRET is not configured.')
  })
})
