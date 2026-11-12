import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  rateLimit: vi.fn(),
  parseJson: vi.fn(),
  listCommunityGroups: vi.fn(),
  getCommunityGroup: vi.fn(),
  listCommunityMembers: vi.fn(),
  listRecentCommunityPosts: vi.fn(),
  listUserCommunityGroups: vi.fn(),
  createCommunityGroup: vi.fn(),
  joinCommunityGroup: vi.fn(),
  updateCommunityGroup: vi.fn(),
  deleteCommunityGroup: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))

vi.mock('@/lib/api-security', () => ({
  rateLimit: mocks.rateLimit,
  parseJson: mocks.parseJson,
}))

vi.mock('@/lib/db/community', () => ({
  listCommunityGroups: mocks.listCommunityGroups,
  getCommunityGroup: mocks.getCommunityGroup,
  listCommunityMembers: mocks.listCommunityMembers,
  listRecentCommunityPosts: mocks.listRecentCommunityPosts,
  listUserCommunityGroups: mocks.listUserCommunityGroups,
  createCommunityGroup: mocks.createCommunityGroup,
  joinCommunityGroup: mocks.joinCommunityGroup,
  updateCommunityGroup: mocks.updateCommunityGroup,
  deleteCommunityGroup: mocks.deleteCommunityGroup,
}))

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { GET, POST } from '@/app/api/community/route'

describe('Neon community API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.rateLimit.mockResolvedValue(null)
  })

  it('returns active community groups from the Neon data layer', async () => {
    const groups = [{ id: '32dbab19-1d3f-4b3b-b8ab-cf74d2639319', name: 'Relief', member_count: 2 }]
    mocks.listCommunityGroups.mockResolvedValue(groups)

    const response = await GET(new NextRequest('http://localhost/api/community') as unknown as NextRequest)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(groups)
  })

  it('requires a Neon-authenticated user before creating a group', async () => {
    mocks.parseJson.mockResolvedValue({
      data: { action: 'create', name: 'Relief group' },
      error: null,
    })
    mocks.getCurrentApplicationUser.mockResolvedValue(null)

    const response = await POST(
      new NextRequest('http://localhost/api/community', { method: 'POST' }) as unknown as NextRequest,
    )

    expect(response.status).toBe(401)
    expect(mocks.createCommunityGroup).not.toHaveBeenCalled()
  })

  it('creates a group for the authenticated application user', async () => {
    const user = { id: '57e7aecf-1c9a-4b3d-a90e-6a1e2bb8ef22', email: 'user@example.test', role: 'user' }
    const group = { id: '32dbab19-1d3f-4b3b-b8ab-cf74d2639319', name: 'Relief group' }
    mocks.parseJson.mockResolvedValue({
      data: { action: 'create', name: 'Relief group' },
      error: null,
    })
    mocks.getCurrentApplicationUser.mockResolvedValue(user)
    mocks.createCommunityGroup.mockResolvedValue(group)

    const response = await POST(
      new NextRequest('http://localhost/api/community', { method: 'POST' }) as unknown as NextRequest,
    )

    expect(response.status).toBe(201)
    expect(mocks.createCommunityGroup).toHaveBeenCalledWith(user.id, {
      action: 'create',
      name: 'Relief group',
    })
  })
})
