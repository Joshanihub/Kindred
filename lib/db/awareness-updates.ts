import { withUserContext } from '@/lib/neon'
import type { AwarenessUpdate, Cause } from '@/lib/types'

export type AwarenessUpdateRecord = AwarenessUpdate & {
  cause: Cause | null
}

export type AwarenessUpdateFilters = {
  causeId?: string
  featured?: boolean
  limit: number
}

export type CreateAwarenessUpdateInput = {
  causeId: string
  title: string
  content: string
  summary: string | null
  sourceName: string | null
  sourceUrl: string | null
  impactMetric: string | null
}

function awarenessUpdateJson(alias: 'update_row' | 'inserted'): string {
  return `to_jsonb(${alias}) || jsonb_build_object('cause', to_jsonb(cause))`
}

export async function getAwarenessUpdates(
  filters: AwarenessUpdateFilters,
): Promise<AwarenessUpdateRecord[]> {
  return withUserContext(null, async (client) => {
    const result = await client.query<{ update: AwarenessUpdateRecord }>(
      `SELECT ${awarenessUpdateJson('update_row')} AS update
       FROM public.awareness_updates AS update_row
       LEFT JOIN public.causes AS cause ON cause.id = update_row.cause_id
       WHERE update_row.verified = true
         AND ($1::uuid IS NULL OR update_row.cause_id = $1)
         AND ($2::boolean IS NULL OR update_row.featured = $2)
       ORDER BY update_row.published_at DESC NULLS LAST,
                update_row.created_at DESC
       LIMIT $3`,
      [filters.causeId ?? null, filters.featured ?? null, filters.limit],
    )
    return result.rows.map((row) => row.update)
  })
}

export async function createAwarenessUpdate(
  userId: string,
  input: CreateAwarenessUpdateInput,
): Promise<AwarenessUpdateRecord | null> {
  return withUserContext(userId, async (client) => {
    const result = await client.query<{ update: AwarenessUpdateRecord }>(
      `WITH inserted AS (
         INSERT INTO public.awareness_updates (
           cause_id, title, content, summary, source_name, source_url,
           impact_metric, verified, published_at
         )
         SELECT $1, $2, $3, $4, $5, $6, $7, true, now()
         WHERE EXISTS (SELECT 1 FROM public.causes WHERE id = $1)
         RETURNING *
       )
       SELECT ${awarenessUpdateJson('inserted')} AS update
       FROM inserted
       LEFT JOIN public.causes AS cause ON cause.id = inserted.cause_id`,
      [
        input.causeId,
        input.title,
        input.content,
        input.summary,
        input.sourceName,
        input.sourceUrl,
        input.impactMetric,
      ],
    )
    return result.rows[0]?.update ?? null
  })
}
