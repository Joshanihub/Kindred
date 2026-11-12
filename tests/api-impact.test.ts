import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getCurrentApplicationUser, withUserContext, query, rateLimit } = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  withUserContext: vi.fn(),
  query: vi.fn(),
  rateLimit: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({ getCurrentApplicationUser }))
vi.mock('@/lib/neon', () => ({ withUserContext }))
vi.mock('@/lib/api-security', () => ({ rateLimit }))
vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: vi.fn() },
}))

import { GET, POST } from '@/app/api/impact/route'

const user = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'user@example.com',
  role: 'user' as const,
}

describe('impact API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rateLimit.mockResolvedValue(null)
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
    query.mockResolvedValue({ rows: [] })
  })

  it('reads campaign metrics through Neon for anonymous visitors', async () => {
    getCurrentApplicationUser.mockResolvedValue(null)
    query.mockResolvedValue({ rows: [{ id: 'metric-1', metric_type: 'people_helped', metric_value: 10 }] })

    const response = await GET(new NextRequest(
      'http://localhost/api/impact?endpoint=campaign_metrics&campaign_id=all',
    ))

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ metrics: [{ metric_type: 'people_helped' }] })
    expect(withUserContext).toHaveBeenCalledWith(null, expect.any(Function))
    expect(query).toHaveBeenCalledWith(expect.stringContaining('public.campaign_outcome_metrics'))
  })

  it('requires moderator access to record campaign metrics', async () => {
    getCurrentApplicationUser.mockResolvedValue(user)

    const response = await POST(new NextRequest('http://localhost/api/impact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'record_metric',
        campaign_id: '550e8400-e29b-41d4-a716-446655440001',
        metric_type: 'people_helped',
        metric_value: 10,
      }),
    }))

    expect(response.status).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it('stores a beneficiary story with the authenticated application user', async () => {
    getCurrentApplicationUser.mockResolvedValue(user)
    query.mockResolvedValue({ rows: [{ id: 'story-1', story_text: 'A sufficiently long story.' }] })

    const response = await POST(new NextRequest('http://localhost/api/impact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'submit_story',
        campaign_id: '550e8400-e29b-41d4-a716-446655440001',
        story_text: 'A sufficiently long story.',
        impact_type: 'shelter',
        consent_to_share: true,
      }),
    }))

    expect(response.status).toBe(201)
    expect(withUserContext).toHaveBeenCalledWith(user.id, expect.any(Function))
    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO public.beneficiary_impact_stories'), expect.arrayContaining([user.id]))
  })
})
