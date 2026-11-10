import { withUserContext } from '@/lib/neon'
import type { Campaign, Cause } from '@/lib/types'

export type CampaignRecord = Campaign & {
  cause: Cause | null
  donation_count: number
}

export type CampaignFilters = {
  id?: string
  slug?: string
  status: 'active' | 'paused' | 'completed' | 'archived' | 'all'
  causeId?: string
  featured?: boolean
}

const campaignJson = `
  to_jsonb(c) || jsonb_build_object(
    'cause', to_jsonb(cause),
    'donation_count', public.get_public_campaign_donation_count(c.id)
  )`

export async function campaignExists(userId: string, campaignId: string): Promise<boolean> {
  return withUserContext(userId, async (client) => {
    const result = await client.query<{ id: string }>(
      'SELECT id FROM public.campaigns WHERE id = $1',
      [campaignId],
    )
    return result.rowCount === 1
  })
}

export async function getCampaigns(
  filters: CampaignFilters,
  userId: string | null = null,
): Promise<CampaignRecord[]> {
  return withUserContext(userId, async (client) => {
    const result = await client.query<{ campaign: CampaignRecord }>(
      `SELECT ${campaignJson} AS campaign
       FROM public.campaigns AS c
       LEFT JOIN public.causes AS cause ON cause.id = c.cause_id
       WHERE ($1::uuid IS NULL OR c.id = $1)
         AND ($2::text IS NULL OR c.slug = $2)
         AND ($3::text = 'all' OR c.status = $3)
         AND ($4::uuid IS NULL OR c.cause_id = $4)
         AND ($5::boolean IS NULL OR c.featured = $5)
       ORDER BY c.featured DESC, c.created_at DESC`,
      [
        filters.id ?? null,
        filters.slug ?? null,
        filters.status,
        filters.causeId ?? null,
        filters.featured ?? null,
      ],
    )
    return result.rows.map((row) => row.campaign)
  })
}

export async function createCampaign(input: {
  userId: string
  causeId: string
  title: string
  description: string | null
  goalAmount: number | null
  imageUrl: string | null
  idempotencySuffix: string
}): Promise<CampaignRecord | null> {
  const slugBase = input.title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '')
  const slug = `${slugBase}-${input.idempotencySuffix}`

  return withUserContext(input.userId, async (client) => {
    await client.query(
      `INSERT INTO public.campaigns (
         cause_id, title, slug, description, goal_amount, image_url,
         created_by, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
       ON CONFLICT (slug) DO NOTHING`,
      [
        input.causeId,
        input.title,
        slug,
        input.description,
        input.goalAmount,
        input.imageUrl,
        input.userId,
      ],
    )
    const result = await client.query<{ campaign: CampaignRecord }>(
      `SELECT ${campaignJson} AS campaign
       FROM public.campaigns AS c
       LEFT JOIN public.causes AS cause ON cause.id = c.cause_id
       WHERE c.slug = $1 AND c.created_by = $2`,
      [slug, input.userId],
    )
    return result.rows[0]?.campaign ?? null
  })
}

export async function updateCampaign(input: {
  userId: string
  campaignId: string
  causeId?: string
  title?: string
  description?: string | null
  goalAmount?: number | null
  imageUrl?: string | null
}): Promise<CampaignRecord | null> {
  return withUserContext(input.userId, async (client) => {
    const result = await client.query<{ campaign: CampaignRecord }>(
      `WITH updated AS (
         UPDATE public.campaigns
         SET cause_id = CASE WHEN $3 THEN $4 ELSE cause_id END,
             title = CASE WHEN $5 THEN $6 ELSE title END,
             description = CASE WHEN $7 THEN $8 ELSE description END,
             goal_amount = CASE WHEN $9 THEN $10 ELSE goal_amount END,
             image_url = CASE WHEN $11 THEN $12 ELSE image_url END,
             updated_at = now()
         WHERE id = $1 AND created_by = $2
         RETURNING *
       )
       SELECT ${campaignJson.replaceAll('c.', 'updated.')} AS campaign
       FROM updated
       LEFT JOIN public.causes AS cause ON cause.id = updated.cause_id`,
      [
        input.campaignId,
        input.userId,
        input.causeId !== undefined,
        input.causeId ?? null,
        input.title !== undefined,
        input.title ?? null,
        input.description !== undefined,
        input.description ?? null,
        input.goalAmount !== undefined,
        input.goalAmount ?? null,
        input.imageUrl !== undefined,
        input.imageUrl ?? null,
      ],
    )
    return result.rows[0]?.campaign ?? null
  })
}

export async function archiveCampaign(userId: string, campaignId: string): Promise<boolean> {
  return withUserContext(userId, async (client) => {
    const result = await client.query(
      `UPDATE public.campaigns
       SET status = 'archived', updated_at = now()
       WHERE id = $1 AND created_by = $2`,
      [campaignId, userId],
    )
    return result.rowCount === 1
  })
}
