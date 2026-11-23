import { beforeEach, describe, expect, it, vi } from 'vitest'

const { withUserContext, query } = vi.hoisted(() => ({
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/neon', () => ({ withUserContext }))

import { getDashboardData } from '@/lib/db/dashboard'

const userId = '550e8400-e29b-41d4-a716-446655440000'

describe('dashboard repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
    query.mockImplementation(async (statement: string) => {
      if (statement.includes('FROM public.users')) return { rows: [{ display_name: 'Test User' }] }
      if (statement.includes('SUM(amount)')) return { rows: [{ total_donated: '5000' }] }
      if (statement.includes('volunteer_registrations')) return { rows: [{ count: 2 }] }
      if (statement.includes('community_memberships')) return { rows: [{ count: 3 }] }
      if (statement.includes('FROM public.donations AS donation')) {
        return { rows: [{
          id: 'donation-1',
          amount: 5000,
          currency: 'USD',
          status: 'succeeded',
          created_at: '2026-01-02T00:00:00.000Z',
          campaign_title: 'Clean Water',
        }] }
      }
      if (statement.includes('FROM public.safety_checkins')) {
        return { rows: [{ id: 'checkin-1', status: 'safe', created_at: '2026-01-03T00:00:00.000Z' }] }
      }
      return { rows: [] }
    })
  })

  it('loads dashboard summaries and recent activity under explicit user context', async () => {
    const data = await getDashboardData(userId)

    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(data).toMatchObject({
      displayName: 'Test User',
      totalDonated: 5000,
      volunteerCount: 2,
      communityCount: 3,
      recentActivity: [
        { id: 'checkin-1', type: 'checkin' },
        { id: 'donation-1', type: 'donation', campaign_title: 'Clean Water' },
      ],
    })
    expect(query).toHaveBeenCalledTimes(6)
    for (const [statement, values] of query.mock.calls) {
      expect(statement).toContain('= $1')
      expect(values).toEqual([userId])
    }
  })
})