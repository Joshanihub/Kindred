import { describe, expect, it, vi } from 'vitest'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { NextRequest } from 'next/server'
import { z } from 'zod'

type TestRequestInit = {
  method?: string
  headers?: Record<string, string>
  body?: string
  cookie?: string
}

function request(url: string, init: TestRequestInit = {}): NextRequest {
  const { cookie, ...requestInit } = init
  const headers = new Headers(requestInit.headers)
  if (cookie) headers.set('cookie', cookie)

  const nextRequest = new NextRequest(url, {
    method: requestInit.method,
    body: requestInit.body,
  })

  const cookies = (headers.get('cookie') || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [name, ...rest] = part.split('=')
      return { name, value: rest.join('=') }
    })

  Object.defineProperty(nextRequest, 'headers', { value: headers })
  Object.defineProperty(nextRequest, 'cookies', {
    value: {
      getAll: () => cookies,
      get: (name: string) => cookies.find((item) => item.name === name),
    },
  })

  return nextRequest
}

describe('API security helpers', () => {
  it('rejects missing bearer auth', async () => {
    const auth = await requireUser(request('http://localhost/api/private'), {
      auth: {
        getUser: vi.fn(async () => ({ data: { user: null }, error: null })),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(async () => ({ data: null })),
          })),
        })),
      })),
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
