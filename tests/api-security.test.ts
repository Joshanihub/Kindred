import { describe, expect, it, vi } from 'vitest'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { z } from 'zod'

function request(url: string, init: RequestInit & { cookie?: string } = {}) {
  const headers = new Headers(init.headers)
  if (init.cookie) headers.set('cookie', init.cookie)
  const cookies = (headers.get('cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [name, ...rest] = part.split('=')
      return { name, value: rest.join('=') }
    })

  return {
    method: init.method || 'GET',
    headers,
    cookies: {
      getAll: () => cookies,
      get: (name: string) => cookies.find((cookie) => cookie.name === name),
    },
    json: async () => JSON.parse(String(init.body || '{}')),
  } as any
}

describe('API security helpers', () => {
  it('rejects missing bearer auth', async () => {
    const auth = await requireUser(request('http://localhost/api/private'), {
      auth: { getUser: vi.fn() },
      from: vi.fn(),
    })

    expect(auth.user).toBeNull()
    expect(auth.error?.status).toBe(401)
  })

  it('enforces role permissions from the users table', async () => {
    const auth = await requireRole(
      request('http://localhost/api/admin', {
        headers: { authorization: 'Bearer valid-token' },
      }),
      {
        auth: {
          getUser: vi.fn(async () => ({
            data: { user: { id: 'user-1', email: 'user@example.com' } },
            error: null,
          })),
        },
        from: vi.fn(() => ({
          select: () => ({
            eq: () => ({
              single: vi.fn(async () => ({ data: { role: 'user' } })),
            }),
          }),
        })),
      },
      ['admin']
    )

    expect(auth.user).toBeNull()
    expect(auth.error?.status).toBe(403)
  })

  it('requires CSRF tokens for cookie based writes', async () => {
    const parsed = await parseJson(
      request('http://localhost/api/community', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        cookie: 'sb-test-auth-token=abc',
        body: JSON.stringify({ name: 'Community' }),
      }),
      z.object({ name: z.string() })
    )

    expect(parsed.data).toBeNull()
    expect(parsed.error?.status).toBe(403)
  })

  it('allows bearer-token writes without CSRF tokens', async () => {
    const parsed = await parseJson(
      request('http://localhost/api/community', {
        method: 'POST',
        headers: {
          authorization: 'Bearer token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ name: 'Community' }),
      }),
      z.object({ name: z.string() })
    )

    expect(parsed.data).toEqual({ name: 'Community' })
    expect(parsed.error).toBeNull()
  })

  it('rate limits with the test fallback when durable Redis is not configured', async () => {
    const first = await rateLimit(request('http://localhost/api/test'), 'test:limited', 1, 60_000)
    const second = await rateLimit(request('http://localhost/api/test'), 'test:limited', 1, 60_000)

    expect(first).toBeNull()
    expect(second?.status).toBe(429)
  })
})
