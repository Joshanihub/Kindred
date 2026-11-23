import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  rateLimit: vi.fn(),
  parseJson: vi.fn(),
  listModerationQueue: vi.fn(),
  markModerationFlagReviewing: vi.fn(),
  moderateCommunityContent: vi.fn(),
  reportCommunityContent: vi.fn(),
  resolveModerationFlag: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({ getCurrentApplicationUser: mocks.getCurrentApplicationUser }))
vi.mock('@/lib/api-security', () => ({ rateLimit: mocks.rateLimit, parseJson: mocks.parseJson }))
vi.mock('@/lib/db/moderation', () => ({
  listModerationQueue: mocks.listModerationQueue,
  markModerationFlagReviewing: mocks.markModerationFlagReviewing,
  moderateCommunityContent: mocks.moderateCommunityContent,
  reportCommunityContent: mocks.reportCommunityContent,
  resolveModerationFlag: mocks.resolveModerationFlag,
}))
vi.mock('@/lib/error-logger', () => ({ errorLogger: { logServerError: mocks.logServerError } }))

import { GET, PATCH, POST } from '@/app/api/moderation/route'

const user = { id: '550e8400-e29b-41d4-a716-446655440000', email: 'user@example.test', role: 'user' }
const moderator = { ...user, role: 'moderator' }
const flagId = 'a7ee09d3-a646-4a63-b446-c8d61797323a'
const contentId = 'd83a8754-026c-4fde-814c-e1e2d9268345'

describe('moderation API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.rateLimit.mockResolvedValue(null)
  })

  it('rejects anonymous moderation queue access', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(null)

    const response = await GET(new NextRequest('http://localhost/api/moderation'))

    expect(response.status).toBe(401)
    expect(mocks.listModerationQueue).not.toHaveBeenCalled()
  })

  it('denies ordinary users access to the moderation queue', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(user)

    const response = await GET(new NextRequest('http://localhost/api/moderation'))

    expect(response.status).toBe(403)
    expect(mocks.listModerationQueue).not.toHaveBeenCalled()
  })

  it('lists the queue for moderators', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(moderator)
    mocks.listModerationQueue.mockResolvedValue([{ id: flagId, status: 'pending' }])

    const response = await GET(new NextRequest('http://localhost/api/moderation'))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ flags: [{ id: flagId, status: 'pending' }] })
    expect(mocks.listModerationQueue).toHaveBeenCalledWith(moderator.id)
  })

  it('allows an authenticated user to report approved community content', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(user)
    mocks.parseJson.mockResolvedValue({
      data: { content_type: 'post', content_id: contentId, reason: 'Contains private information' },
      error: null,
    })
    mocks.reportCommunityContent.mockResolvedValue({ id: flagId, status: 'pending' })

    const response = await POST(new NextRequest('http://localhost/api/moderation', { method: 'POST' }))

    expect(response.status).toBe(201)
    expect(mocks.reportCommunityContent).toHaveBeenCalledWith(user.id, {
      contentType: 'post',
      contentId,
      reason: 'Contains private information',
    })
  })

  it('denies ordinary users moderation writes', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(user)

    const response = await PATCH(new NextRequest('http://localhost/api/moderation', { method: 'PATCH' }))

    expect(response.status).toBe(403)
    expect(mocks.parseJson).not.toHaveBeenCalled()
  })

  it('lets moderators reject a community post', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(moderator)
    mocks.parseJson.mockResolvedValue({
      data: {
        action: 'moderate_content',
        content_type: 'post',
        content_id: contentId,
        status: 'rejected',
        reason: 'Violates community guidelines',
      },
      error: null,
    })
    mocks.moderateCommunityContent.mockResolvedValue({ id: contentId })

    const response = await PATCH(new NextRequest('http://localhost/api/moderation', { method: 'PATCH' }))

    expect(response.status).toBe(200)
    expect(mocks.moderateCommunityContent).toHaveBeenCalledWith(moderator.id, {
      contentType: 'post',
      contentId,
      status: 'rejected',
      reason: 'Violates community guidelines',
    })
  })
})