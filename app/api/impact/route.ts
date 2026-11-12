import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { withUserContext } from '@/lib/neon'
import { rateLimit } from '@/lib/api-security'
import { z } from 'zod'

const impactActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('record_metric'),
    campaign_id: z.string().uuid(),
    metric_type: z.string().trim().min(2).max(120),
    metric_value: z.coerce.number().finite(),
    supporting_evidence: z.string().trim().max(3000).optional().nullable(),
  }),
  z.object({
    action: z.literal('submit_story'),
    campaign_id: z.string().uuid(),
    beneficiary_name: z.string().trim().max(120).optional().nullable(),
    story_text: z.string().trim().min(10).max(5000),
    impact_type: z.string().trim().min(2).max(120),
    before_photo_url: z.string().url().optional().nullable(),
    after_photo_url: z.string().url().optional().nullable(),
    consent_to_share: z.boolean(),
  }),
])

const querySchema = z.object({
  endpoint: z.enum(['dashboard', 'donor_impact', 'campaign_metrics', 'stories']).default('dashboard'),
  donor_id: z.string().uuid().optional(),
  campaign_id: z.union([z.literal('all'), z.string().uuid()]).optional(),
})

type CampaignMetric = {
  id: string
  campaign_id: string
  metric_type: string
  metric_value: number
  measurement_date: string
  verified_by: string | null
  supporting_evidence: string | null
}

type ImpactStory = {
  id: string
  campaign_id: string
  beneficiary_name: string | null
  story_text: string
  impact_type: string
  before_photo_url: string | null
  after_photo_url: string | null
  consent_to_share: boolean
  created_at: string
}

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'impact:get', 60)
    if (limited) return limited

    const parsedQuery = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
    if (!parsedQuery.success) {
      return NextResponse.json({ error: 'Invalid impact query' }, { status: 400 })
    }

    const { endpoint, campaign_id: campaignId } = parsedQuery.data
    const user = await getCurrentApplicationUser()

    if (endpoint === 'donor_impact') {
      if (!user) return unauthorized()
      if (parsedQuery.data.donor_id && parsedQuery.data.donor_id !== user.id && user.role === 'user') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      const impact = await withUserContext(user.id, async (client) => {
        const result = await client.query(
          `SELECT id, donor_id, total_donated, total_campaigns, lives_helped_estimate,
                  impact_score, last_donation_date, created_at, updated_at
           FROM public.donor_impact_metrics
           WHERE donor_id = $1
           ORDER BY updated_at DESC
           LIMIT 1`,
          [parsedQuery.data.donor_id ?? user.id],
        )
        return result.rows[0] ?? null
      })
      return NextResponse.json({ impact })
    }

    if (endpoint === 'campaign_metrics') {
      if (!campaignId) return NextResponse.json({ error: 'campaign_id is required' }, { status: 400 })
      const metrics = await withUserContext(user?.id ?? null, async (client) => {
        const result = campaignId === 'all'
          ? await client.query<CampaignMetric>(
            `SELECT id, campaign_id, metric_type, metric_value, measurement_date,
                    verified_by, supporting_evidence
             FROM public.campaign_outcome_metrics
             ORDER BY measurement_date DESC
             LIMIT 100`,
          )
          : await client.query<CampaignMetric>(
            `SELECT id, campaign_id, metric_type, metric_value, measurement_date,
                    verified_by, supporting_evidence
             FROM public.campaign_outcome_metrics
             WHERE campaign_id = $1
             ORDER BY measurement_date DESC
             LIMIT 100`,
            [campaignId],
          )
        return result.rows
      })
      return NextResponse.json({ metrics })
    }

    if (endpoint === 'stories') {
      const stories = await withUserContext(user?.id ?? null, async (client) => {
        const result = await client.query<ImpactStory>(
          `SELECT id, campaign_id, beneficiary_name, story_text, impact_type,
                  before_photo_url, after_photo_url, consent_to_share, created_at
           FROM public.beneficiary_impact_stories
           WHERE approved = true
           ORDER BY created_at DESC
           LIMIT 10`,
        )
        return result.rows
      })
      return NextResponse.json({ stories })
    }

    const dashboard = await withUserContext(user?.id ?? null, async (client) => {
      const [metrics, stories, totals, regions] = await Promise.all([
        client.query<CampaignMetric>(
          `SELECT id, campaign_id, metric_type, metric_value, measurement_date,
                  verified_by, supporting_evidence
           FROM public.campaign_outcome_metrics
           ORDER BY measurement_date DESC
           LIMIT 100`,
        ),
        client.query<ImpactStory>(
          `SELECT id, campaign_id, beneficiary_name, story_text, impact_type,
                  before_photo_url, after_photo_url, consent_to_share, created_at
           FROM public.beneficiary_impact_stories
           WHERE approved = true
           ORDER BY created_at DESC
           LIMIT 10`,
        ),
        client.query<{ total_donations: string; user_total: string; user_campaigns: string }>(
          `SELECT
             COALESCE(SUM(amount) FILTER (WHERE status = 'succeeded'), 0)::text AS total_donations,
             COALESCE(SUM(amount) FILTER (WHERE status = 'succeeded' AND user_id = $1), 0)::text AS user_total,
             COUNT(DISTINCT campaign_id) FILTER (WHERE status = 'succeeded' AND user_id = $1)::text AS user_campaigns
           FROM public.donations`,
          [user?.id ?? null],
        ),
        client.query<{ regions_served: string }>(
          `SELECT COUNT(DISTINCT location_name)::text AS regions_served
           FROM public.crisis_alerts`,
        ),
      ])

      const totalsRow = totals.rows[0]
      return {
        metrics: metrics.rows,
        stories: stories.rows,
        globalStats: {
          totalDonations: Number(totalsRow?.total_donations ?? 0) / 100,
          regionsServed: Number(regions.rows[0]?.regions_served ?? 0),
        },
        userStats: {
          totalDonated: Number(totalsRow?.user_total ?? 0) / 100,
          livesTouched: Math.floor(Number(totalsRow?.user_total ?? 0) / 2500),
          campaignsSupported: Number(totalsRow?.user_campaigns ?? 0),
        },
      }
    })
    return NextResponse.json(dashboard)
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'impact', context: 'Error fetching impact data:' })
    return NextResponse.json(
      { error: 'Failed to fetch impact data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'impact:post', 30)
    if (limited) return limited

    let input: unknown
    try {
      input = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    const parsed = impactActionSchema.safeParse(input)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' }, { status: 400 })
    }

    const user = await getCurrentApplicationUser()
    if (!user) return unauthorized()

    if (parsed.data.action === 'record_metric') {
      if (user.role !== 'admin' && user.role !== 'moderator') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      const { campaign_id, metric_type, metric_value, supporting_evidence } = parsed.data

      const metric = await withUserContext(user.id, async (client) => {
        const result = await client.query<CampaignMetric>(
          `INSERT INTO public.campaign_outcome_metrics
             (campaign_id, metric_type, metric_value, measurement_date, verified_by, supporting_evidence)
           VALUES ($1, $2, $3, now(), $4, $5)
           RETURNING id, campaign_id, metric_type, metric_value, measurement_date,
                     verified_by, supporting_evidence`,
          [campaign_id, metric_type, metric_value, user.id, supporting_evidence ?? null],
        )
        return result.rows[0]
      })
      return NextResponse.json({ metric }, { status: 201 })
    }

    if (parsed.data.action === 'submit_story') {
      const {
        campaign_id,
        beneficiary_name,
        story_text,
        impact_type,
        before_photo_url,
        after_photo_url,
        consent_to_share,
      } = parsed.data
      const story = await withUserContext(user.id, async (client) => {
        const result = await client.query<ImpactStory>(
          `INSERT INTO public.beneficiary_impact_stories
             (campaign_id, beneficiary_name, story_text, impact_type, before_photo_url,
              after_photo_url, created_by_id, consent_to_share, approved)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, false)
           RETURNING id, campaign_id, beneficiary_name, story_text, impact_type,
                     before_photo_url, after_photo_url, consent_to_share, created_at`,
          [campaign_id, beneficiary_name ?? null, story_text, impact_type,
            before_photo_url ?? null, after_photo_url ?? null, user.id, consent_to_share],
        )
        return result.rows[0]
      })
      return NextResponse.json({ story }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'impact', context: 'Error in impact:' })
    return NextResponse.json(
      { error: 'Failed to process impact request' },
      { status: 500 }
    )
  }
}
