import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getSql, withUserContext, query } = vi.hoisted(() => ({
  getSql: vi.fn(),
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/neon', () => ({ getSql, withUserContext }))

import {
  createCommunityGroup,
  joinCommunityGroup,
  listCommunityMembers,
  listUserCommunityGroups,
} from '@/lib/db/community'

const userId = '550e8400-e29b-41d4-a716-446655440000'
const groupId = 'd83a8754-026c-4fde-814c-e1e2d9268345'

describe('community repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
  })

  it('loads a user membership list with that user as the RLS context', async () => {
    query.mockResolvedValue({ rows: [{ id: 'membership-1', group_id: groupId }] })

    await expect(listUserCommunityGroups(userId)).resolves.toEqual([
      { id: 'membership-1', group_id: groupId },
    ])

    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE membership.user_id = $1'), [userId])
    expect(getSql).not.toHaveBeenCalled()
  })

  it('loads visible members with the caller context and explicit membership filter', async () => {
    query.mockResolvedValue({ rows: [{ user_id: userId }] })

    await listCommunityMembers(groupId, userId, false)

    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('AND ($3::boolean OR membership.user_id = $2)'),
      [groupId, userId, false],
    )
  })

  it('creates a group and its initial admin membership in one user transaction', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: groupId, name: 'Relief' }] })
      .mockResolvedValueOnce({ rows: [] })

    await createCommunityGroup(userId, { name: 'Relief' })

    expect(withUserContext).toHaveBeenCalledTimes(1)
    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(query).toHaveBeenCalledTimes(2)
    expect(query.mock.calls[1][0]).toContain("VALUES ($1, $2, 'admin')")
  })

  it('increments the member count only when a join creates a new membership', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 'membership-1', group_id: groupId, user_id: userId }] })
      .mockResolvedValueOnce({ rows: [] })

    await joinCommunityGroup(groupId, userId)

    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(query).toHaveBeenCalledTimes(2)
    expect(query.mock.calls[1][0]).toContain('member_count = member_count + 1')
  })

  it('does not increment the member count for an existing membership', async () => {
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 'membership-1', group_id: groupId, user_id: userId }] })

    const result = await joinCommunityGroup(groupId, userId)

    expect(result).toMatchObject({ id: 'membership-1' })
    expect(query).toHaveBeenCalledTimes(2)
    expect(query.mock.calls.some(([statement]) => String(statement).includes('member_count = member_count + 1')))
      .toBe(false)
  })
})