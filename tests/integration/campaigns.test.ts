import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  getCampaigns: vi.fn(),
  createCampaign: vi.fn(),
  updateCampaign: vi.fn(),
  archiveCampaign: vi.fn(),
  reserveIdempotency: vi.fn(),
  completeIdempotency: vi.fn(),
  rateLimit: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))

vi.mock('@/lib/db/campaigns', () => ({
  getCampaigns: mocks.getCampaigns,
  createCampaign: mocks.createCampaign,
  updateCampaign: mocks.updateCampaign,
  archiveCampaign: mocks.archiveCampaign,
}))

vi.mock('@/lib/db/idempotency', () => ({
  reserveIdempotency: mocks.reserveIdempotency,
  completeIdempotency: mocks.completeIdempotency,
}))

vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit: mocks.rateLimit }
})

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { DELETE, GET, PATCH, POST } from '@/app/api/campaigns/route'

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'moderator@example.com',
  role: 'moderator' as const,
}
const campaignId = '22222222-2222-4222-8222-222222222222'
const campaign = {
  id: campaignId,
  slug: 'relief-campaign',
  title: 'Relief campaign',
  cause_id: '33333333-3333-4333-8333-333333333333',
  cause: { id: '33333333-3333-4333-8333-333333333333', name: 'Emergency relief' },
  goal_amount: 500000,
  raised_amount: 10000,
  status: 'active',
  donation_count: 2,
}

function createRequest(
  url: string,
  method: string,
  body?: unknown,
  withIdempotencyKey = true,
): NextRequest {
  const headers: Record<string, string> = { origin: 'http://localhost' }
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (withIdempotencyKey) headers['idempotency-key'] = 'campaign-key-1'
  return new NextRequest(url, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

describe('Campaigns API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentApplicationUser.mockResolvedValue(user)
    mocks.getCampaigns.mockResolvedValue([campaign])
    mocks.createCampaign.mockResolvedValue(campaign)
    mocks.updateCampaign.mockResolvedValue(campaign)
    mocks.archiveCampaign.mockResolvedValue(true)
    mocks.reserveIdempotency.mockResolvedValue({ kind: 'new' })
    mocks.completeIdempotency.mockResolvedValue(undefined)
    mocks.rateLimit.mockResolvedValue(null)
  })

  it('loads campaign lists through the public Neon repository', async () => {
    const response = await GET(new NextRequest('http://localhost/api/campaigns?status=all&featured=true'))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([campaign])
    expect(mocks.getCampaigns).toHaveBeenCalledWith({
      id: undefined,
      slug: undefined,
      status: 'all',
      causeId: undefined,
      featured: true,
    })
  })

  it('validates campaign identifiers before querying Neon', async () => {
    const response = await GET(new NextRequest('http://localhost/api/campaigns?id=invalid'))

    expect(response.status).toBe(400)
    expect(mocks.getCampaigns).not.toHaveBeenCalled()
  })

  it('rejects unauthorized campaign creation', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValueOnce(null)

    const response = await POST(createRequest('http://localhost/api/campaigns', 'POST', {
      causeId: campaign.cause_id,
      title: 'Relief campaign',
    }))

    expect(response.status).toBe(401)
    expect(mocks.createCampaign).not.toHaveBeenCalled()
  })

  it('requires moderator or admin role to create a campaign', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValueOnce({ ...user, role: 'user' })

    const response = await POST(createRequest('http://localhost/api/campaigns', 'POST', {
      causeId: campaign.cause_id,
      title: 'Relief campaign',
    }))

    expect(response.status).toBe(403)
    expect(mocks.createCampaign).not.toHaveBeenCalled()
  })

  it('creates a campaign with converted cents and caches the result', async () => {
    const response = await POST(createRequest('http://localhost/api/campaigns', 'POST', {
      causeId: campaign.cause_id,
      title: 'Relief campaign',
      goalAmount: 5000,
    }))

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual(campaign)
    expect(mocks.createCampaign).toHaveBeenCalledWith(expect.objectContaining({
      userId: user.id,
      causeId: campaign.cause_id,
      title: 'Relief campaign',
      goalAmount: 500000,
    }))
    expect(mocks.completeIdempotency).toHaveBeenCalledWith(
      user.id,
      '/api/campaigns:POST',
      'campaign-key-1',
      201,
      campaign,
    )
  })

  it('replays a previously completed campaign create', async () => {
    mocks.reserveIdempotency.mockResolvedValueOnce({ kind: 'replay', status: 201, body: campaign })

    const response = await POST(createRequest('http://localhost/api/campaigns', 'POST', {
      causeId: campaign.cause_id,
      title: 'Relief campaign',
      goalAmount: 5000,
    }))

    expect(response.status).toBe(201)
    expect(mocks.createCampaign).not.toHaveBeenCalled()
  })

  it('requires an idempotency key for campaign updates', async () => {
    const response = await PATCH(createRequest('http://localhost/api/campaigns', 'PATCH', {
      id: campaignId,
      title: 'Updated campaign',
    }, false))

    expect(response.status).toBe(400)
    expect(mocks.updateCampaign).not.toHaveBeenCalled()
  })

  it('updates only the campaign owned by the authenticated application user', async () => {
    const response = await PATCH(createRequest('http://localhost/api/campaigns', 'PATCH', {
      id: campaignId,
      title: 'Updated campaign',
      goalAmount: 5500,
    }))

    expect(response.status).toBe(200)
    expect(mocks.updateCampaign).toHaveBeenCalledWith(expect.objectContaining({
      userId: user.id,
      campaignId,
      title: 'Updated campaign',
      goalAmount: 550000,
    }))
  })

  it('archives campaigns instead of deleting donation history', async () => {
    const response = await DELETE(createRequest('http://localhost/api/campaigns', 'DELETE', { id: campaignId }))

    expect(response.status).toBe(200)
    expect(mocks.archiveCampaign).toHaveBeenCalledWith(user.id, campaignId)
  })
})
