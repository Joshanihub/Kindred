import 'server-only'

import { withUserContext } from '@/lib/neon'

type TotalRow = { total_donated: string | number }
type CountRow = { count: string | number }
type DonationActivityRow = {
  id: string
  amount: string | number
  currency: string
  status: string
  created_at: string
  campaign_title: string | null
}
type CheckinActivityRow = {
  id: string
  status: string
  created_at: string
}

export type DashboardActivity =
  | {
      id: string
      type: 'donation'
      amount: number
      currency: string
      status: string
      created_at: string
      campaign_title: string | null
    }
  | {
      id: string
      type: 'checkin'
      status: string
      created_at: string
    }

export type DashboardData = {
  displayName: string | null
  totalDonated: number
  volunteerCount: number
  communityCount: number
  recentActivity: DashboardActivity[]
}

export async function getDashboardData(userId: string): Promise<DashboardData> {
  return withUserContext(userId, async (client) => {
    const [profile, totals, volunteerCount, communityCount, donations, checkins] = await Promise.all([
      client.query<{ display_name: string | null }>(
        `SELECT display_name FROM public.users WHERE id = $1`,
        [userId],
      ),
      client.query<TotalRow>(
        `SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'succeeded'), 0)::float8 AS total_donated
         FROM public.donations
         WHERE requester_user_id = $1 OR user_id = $1`,
        [userId],
      ),
      client.query<CountRow>(
        `SELECT COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS count
         FROM public.volunteer_registrations
         WHERE user_id = $1`,
        [userId],
      ),
      client.query<CountRow>(
        `SELECT COUNT(*)::int AS count
         FROM public.community_memberships
         WHERE user_id = $1`,
        [userId],
      ),
      client.query<DonationActivityRow>(
        `SELECT donation.id, donation.amount::float8 AS amount, donation.currency,
                donation.status, donation.created_at::text AS created_at,
                campaign.title AS campaign_title
         FROM public.donations AS donation
         LEFT JOIN public.campaigns AS campaign ON campaign.id = donation.campaign_id
         WHERE donation.requester_user_id = $1 OR donation.user_id = $1
         ORDER BY donation.created_at DESC
         LIMIT 3`,
        [userId],
      ),
      client.query<CheckinActivityRow>(
        `SELECT id, status, created_at::text AS created_at
         FROM public.safety_checkins
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 3`,
        [userId],
      ),
    ])

    const recentActivity: DashboardActivity[] = [
      ...donations.rows.map((donation) => ({
        ...donation,
        amount: Number(donation.amount),
        type: 'donation' as const,
      })),
      ...checkins.rows.map((checkin) => ({ ...checkin, type: 'checkin' as const })),
    ]
      .sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at))
      .slice(0, 5)

    return {
      displayName: profile.rows[0]?.display_name ?? null,
      totalDonated: Number(totals.rows[0]?.total_donated ?? 0),
      volunteerCount: Number(volunteerCount.rows[0]?.count ?? 0),
      communityCount: Number(communityCount.rows[0]?.count ?? 0),
      recentActivity,
    }
  })
}