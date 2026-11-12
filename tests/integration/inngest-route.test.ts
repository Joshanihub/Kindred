import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const handlerMocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}))

vi.mock('inngest/next', () => ({
  serve: () => ({
    GET: handlerMocks.get,
    POST: handlerMocks.post,
    PUT: handlerMocks.put,
  }),
}))
vi.mock('@/inngest/client', () => ({ inngest: {} }))
vi.mock('@/inngest/functions', () => ({ functions: [] }))

import { GET, POST, PUT } from '@/app/api/inngest/route'

describe('Inngest route configuration', () => {
  beforeEach(() => {
    vi.stubEnv('INNGEST_EVENT_KEY', '')
    vi.stubEnv('INNGEST_SIGNING_KEY', '')
    handlerMocks.get.mockResolvedValue(new Response('handled'))
    handlerMocks.post.mockResolvedValue(new Response('handled'))
    handlerMocks.put.mockResolvedValue(new Response('handled'))
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns a request-ID-bearing 503 when provider credentials are absent', async () => {
    const response = await GET(new NextRequest('http://localhost/api/inngest'), {})
    const body = await response.json()

    expect(response.status).toBe(503)
    expect(response.headers.get('x-request-id')).toBe(body.requestId)
    expect(body).toMatchObject({
      error: 'Background processing is not configured',
      code: 'INNGEST_NOT_CONFIGURED',
      statusCode: 503,
    })
    expect(handlerMocks.get).not.toHaveBeenCalled()
  })

  it('requires both event and signing keys before dispatching any method', async () => {
    vi.stubEnv('INNGEST_EVENT_KEY', 'event-key')

    const response = await POST(new NextRequest('http://localhost/api/inngest', { method: 'POST' }), {})

    expect(response.status).toBe(503)
    expect(handlerMocks.post).not.toHaveBeenCalled()

    vi.stubEnv('INNGEST_SIGNING_KEY', 'signing-key')
    const configuredResponse = await PUT(new NextRequest('http://localhost/api/inngest', { method: 'PUT' }), {})

    expect(configuredResponse.status).toBe(200)
    expect(handlerMocks.put).toHaveBeenCalledOnce()
  })
})
