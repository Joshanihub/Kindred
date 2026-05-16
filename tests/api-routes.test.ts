import { describe, expect, it, vi } from 'vitest'
import { POST as createCampaign } from '@/app/api/campaigns/route'
import { POST as createCommunity } from '@/app/api/community/route'
import { POST as createDonation } from '@/app/api/donations/route'
import { POST as createVolunteer } from '@/app/api/volunteer/route'

vi.mock('@/lib/supabase', () => {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    single: vi.fn(async () => ({ data: null, error: null })),
    insert: vi.fn(() => chain),
  }

  return {
    supabase: {
      auth: { getUser: vi.fn(async () => ({ data: { user: null }, error: new Error('unauthorized') })) },
      from: vi.fn(() => chain),
    },
    getServerSupabase: () => ({
      auth: { getUser: vi.fn(async () => ({ data: { user: null }, error: new Error('unauthorized') })) },
      from: vi.fn(() => chain),
    }),
  }
})

function jsonRequest(path: string, body: unknown) {
  const headers = new Headers({ 'content-type': 'application/json' })

  return {
    method: 'POST',
    headers,
    cookies: {
      getAll: () => [],
      get: () => undefined,
    },
    nextUrl: new URL(`http://localhost${path}`),
    json: async () => body,
  } as any
}

describe('API route permission boundaries', () => {
  it('campaign creation requires authentication', async () => {
    const response = await createCampaign(jsonRequest('/api/campaigns', {
      causeId: '00000000-0000-4000-8000-000000000001',
      title: 'Emergency food support',
    }))

    expect(response.status).toBe(401)
  })

  it('volunteer writes require authentication', async () => {
    const response = await createVolunteer(jsonRequest('/api/volunteer', {
      type: 'register',
      eventId: '00000000-0000-4000-8000-000000000001',
    }))

    expect(response.status).toBe(401)
  })

  it('community writes require authentication', async () => {
    const response = await createCommunity(jsonRequest('/api/community', {
      type: 'group',
      name: 'Mutual aid group',
      description: 'Local support coordination',
    }))

    expect(response.status).toBe(401)
  })

  it('donation creation validates input before contacting Stripe', async () => {
    const response = await createDonation(jsonRequest('/api/donations', {
      campaignId: 'not-a-uuid',
      amount: 0,
    }))

    expect(response.status).toBe(400)
  })
})
