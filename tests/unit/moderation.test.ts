import { beforeEach, describe, expect, it, vi } from 'vitest'

const { withUserContext, query } = vi.hoisted(() => ({
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/neon', () => ({ withUserContext }))

import {
  listModerationQueue,
  moderateCommunityContent,
  reportCommunityContent,
} from '@/lib/db/moderation'

const userId = '550e8400-e29b-41d4-a716-446655440000'
const contentId = 'd83a8754-026c-4fde-814c-e1e2d9268345'

describe('moderation repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
  })

  it('loads pending and reviewing flags in moderator context', async () => {
    query.mockResolvedValue({ rows: [{ id: 'flag-1', content_type: 'post', content: 'Reported text' }] })

    const queue = await listModerationQueue(userId)

    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(query.mock.calls[0][0]).toContain("flag.status IN ('pending', 'reviewing')")
    expect(query.mock.calls[0][0]).toContain('NOT post.is_anonymous')
    expect(queue).toEqual([{ id: 'flag-1', content_type: 'post', content: 'Reported text' }])
  })

  it('only accepts reports for visible approved content', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: contentId }] })
      .mockResolvedValueOnce({ rows: [{ id: 'flag-1', status: 'pending' }] })

    const flag = await reportCommunityContent(userId, {
      contentType: 'reply',
      contentId,
      reason: 'Contains private information',
    })

    expect(query.mock.calls[0][0]).toContain("status = 'approved' AND user_id IS DISTINCT FROM $2")
    expect(query.mock.calls[0][1]).toEqual([contentId, userId])
    expect(query.mock.calls[1][1]).toEqual(['reply', contentId, userId, 'Contains private information'])
    expect(flag).toMatchObject({ id: 'flag-1', status: 'pending' })
  })

  it('moderates content and resolves its open flags in the same transaction', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: contentId }] })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })

    const result = await moderateCommunityContent(userId, {
      contentType: 'post',
      contentId,
      status: 'rejected',
      reason: 'Violates community guidelines',
    })

    expect(result).toEqual({ id: contentId })
    expect(query.mock.calls[0][0]).toContain('UPDATE public.community_posts')
    expect(query.mock.calls[0][1]).toEqual([contentId, 'rejected', userId])
    expect(query.mock.calls[1][0]).toContain("status = 'resolved'")
    expect(query.mock.calls[1][1]).toEqual(['post', contentId, 'Violates community guidelines', userId])
  })
})