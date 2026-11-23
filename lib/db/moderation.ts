import 'server-only'

import { withUserContext } from '@/lib/neon'

export type ModerationContentType = 'post' | 'reply'
export type ModerationContentStatus = 'approved' | 'rejected'

export type ModerationQueueItem = {
  id: string
  content_type: ModerationContentType | 'donation_message'
  content_id: string
  reason: string
  status: 'pending' | 'reviewing'
  action_taken: string | null
  created_at: string
  reporter_name: string | null
  content_title: string | null
  content: string | null
  author_name: string | null
  content_status: 'pending' | 'approved' | 'rejected' | null
}

type ModerationFlagRow = {
  id: string
  content_type: ModerationQueueItem['content_type']
  content_id: string
  reason: string
  status: 'pending' | 'reviewing' | 'resolved' | 'dismissed'
  action_taken: string | null
  created_at: string
}

export async function listModerationQueue(moderatorId: string): Promise<ModerationQueueItem[]> {
  return withUserContext(moderatorId, async (client) => {
    const result = await client.query<ModerationQueueItem>(
      `SELECT flag.id, flag.content_type, flag.content_id, flag.reason, flag.status,
              flag.action_taken, flag.created_at::text AS created_at,
              reporter.display_name AS reporter_name,
              CASE WHEN flag.content_type = 'post' THEN post.title
                   WHEN flag.content_type = 'reply' THEN parent_post.title
                   ELSE NULL END AS content_title,
              CASE WHEN flag.content_type = 'post' THEN post.content
                   WHEN flag.content_type = 'reply' THEN reply.content
                   ELSE NULL END AS content,
              CASE WHEN flag.content_type = 'post' AND NOT post.is_anonymous THEN post_author.display_name
                   WHEN flag.content_type = 'reply' AND NOT reply.is_anonymous THEN reply_author.display_name
                   ELSE NULL END AS author_name,
              CASE WHEN flag.content_type = 'post' THEN post.status
                   WHEN flag.content_type = 'reply' THEN reply.status
                   ELSE NULL END AS content_status
       FROM public.moderation_flags AS flag
       LEFT JOIN public.users AS reporter ON reporter.id = flag.reported_by
       LEFT JOIN public.community_posts AS post
         ON flag.content_type = 'post' AND post.id = flag.content_id
       LEFT JOIN public.users AS post_author ON post_author.id = post.user_id
       LEFT JOIN public.community_replies AS reply
         ON flag.content_type = 'reply' AND reply.id = flag.content_id
       LEFT JOIN public.community_posts AS parent_post ON parent_post.id = reply.post_id
       LEFT JOIN public.users AS reply_author ON reply_author.id = reply.user_id
       WHERE flag.status IN ('pending', 'reviewing')
       ORDER BY flag.created_at ASC
       LIMIT 100`,
    )
    return result.rows
  })
}

export async function reportCommunityContent(
  userId: string,
  input: { contentType: ModerationContentType; contentId: string; reason: string },
): Promise<ModerationFlagRow | null> {
  return withUserContext(userId, async (client) => {
    const table = input.contentType === 'post' ? 'public.community_posts' : 'public.community_replies'
    const visible = await client.query<{ id: string }>(
      `SELECT id FROM ${table}
       WHERE id = $1 AND status = 'approved' AND user_id IS DISTINCT FROM $2
       LIMIT 1`,
      [input.contentId, userId],
    )
    if (!visible.rows[0]) return null

    const result = await client.query<ModerationFlagRow>(
      `INSERT INTO public.moderation_flags (content_type, content_id, reported_by, reason)
       VALUES ($1, $2, $3, $4)
       RETURNING id, content_type, content_id, reason, status, action_taken,
                 created_at::text AS created_at`,
      [input.contentType, input.contentId, userId, input.reason],
    )
    return result.rows[0] ?? null
  })
}

export async function markModerationFlagReviewing(moderatorId: string, flagId: string) {
  return withUserContext(moderatorId, async (client) => {
    const result = await client.query<ModerationFlagRow>(
      `UPDATE public.moderation_flags
       SET status = 'reviewing', reviewed_by = $2
       WHERE id = $1 AND status = 'pending'
       RETURNING id, content_type, content_id, reason, status, action_taken,
                 created_at::text AS created_at`,
      [flagId, moderatorId],
    )
    return result.rows[0] ?? null
  })
}

export async function resolveModerationFlag(
  moderatorId: string,
  flagId: string,
  status: 'resolved' | 'dismissed',
  actionTaken: string | null,
) {
  return withUserContext(moderatorId, async (client) => {
    const result = await client.query<ModerationFlagRow>(
      `UPDATE public.moderation_flags
       SET status = $2, action_taken = $3, reviewed_by = $4
       WHERE id = $1 AND status IN ('pending', 'reviewing')
       RETURNING id, content_type, content_id, reason, status, action_taken,
                 created_at::text AS created_at`,
      [flagId, status, actionTaken, moderatorId],
    )
    return result.rows[0] ?? null
  })
}

export async function moderateCommunityContent(
  moderatorId: string,
  input: {
    contentType: ModerationContentType
    contentId: string
    status: ModerationContentStatus
    reason: string | null
  },
) {
  return withUserContext(moderatorId, async (client) => {
    const table = input.contentType === 'post' ? 'public.community_posts' : 'public.community_replies'
    const updated = await client.query<{ id: string }>(
      `UPDATE ${table}
       SET status = $2, moderated_by = $3
       WHERE id = $1
       RETURNING id`,
      [input.contentId, input.status, moderatorId],
    )
    if (!updated.rows[0]) return null

    const actionTaken = input.reason || `Content ${input.status}`
    await client.query(
      `UPDATE public.moderation_flags
       SET status = 'resolved', action_taken = $3, reviewed_by = $4
       WHERE content_type = $1 AND content_id = $2
         AND status IN ('pending', 'reviewing')`,
      [input.contentType, input.contentId, actionTaken, moderatorId],
    )
    return updated.rows[0]
  })
}