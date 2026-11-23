import 'server-only'

import type { PoolClient } from '@neondatabase/serverless'
import { z } from 'zod'
import { getSql, withUserContext } from '@/lib/neon'

const communityGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  cause_id: z.string().nullable(),
  created_by: z.string().nullable(),
  member_count: z.number(),
  active: z.boolean(),
  created_at: z.string(),
})

export type CommunityGroup = {
  id: string
  name: string
  description: string | null
  location: string | null
  cause_id: string | null
  created_by: string | null
  member_count: number
  active: boolean
  created_at: string
}

export type CommunityPost = {
  id: string
  user_id: string | null
  content: string
  created_at: string
  language: string
  users: { display_name: string | null } | null
}

export type CommunityMembership = {
  id: string
  group_id: string
  user_id: string
  role: 'member' | 'moderator' | 'admin'
  joined_at: string
}

export async function listCommunityGroups(): Promise<CommunityGroup[]> {
  const sql = getSql()
  const rows = await sql`
    SELECT id, name, description, location, cause_id, created_by, member_count, active, created_at
    FROM public.community_groups
    WHERE active = true
    ORDER BY member_count DESC, created_at DESC
    LIMIT 100
  `
  return z.array(communityGroupSchema).parse(rows)
}

export async function getCommunityGroup(groupId: string): Promise<CommunityGroup | null> {
  const sql = getSql()
  const rows = await sql`
    SELECT id, name, description, location, cause_id, created_by, member_count, active, created_at
    FROM public.community_groups
    WHERE id = ${groupId}::uuid AND active = true
    LIMIT 1
  `
  const parsedRows = z.array(communityGroupSchema).parse(rows)
  return parsedRows[0] ?? null
}

export async function listCommunityMembers(
  groupId: string,
  userId: string | null,
  canModerate: boolean,
) {
  return withUserContext(userId, async (client) => {
    const result = await client.query(
      `SELECT membership.id, membership.user_id, membership.role, membership.joined_at,
              app_user.display_name, app_user.avatar_url
       FROM public.community_memberships AS membership
       JOIN public.users AS app_user ON app_user.id = membership.user_id
       WHERE membership.group_id = $1
         AND ($3::boolean OR membership.user_id = $2)
       ORDER BY membership.joined_at ASC
       LIMIT 200`,
      [groupId, userId, canModerate],
    )
    return result.rows
  })
}

export async function listUserCommunityGroups(userId: string) {
  return withUserContext(userId, async (client) => {
    const result = await client.query(
      `SELECT membership.id, membership.group_id, membership.user_id, membership.role,
              membership.joined_at,
              jsonb_build_object(
                'id', community.id,
                'name', community.name,
                'description', community.description,
                'location', community.location,
                'cause_id', community.cause_id,
                'member_count', community.member_count,
                'active', community.active,
                'created_at', community.created_at
              ) AS community_groups
       FROM public.community_memberships AS membership
       JOIN public.community_groups AS community ON community.id = membership.group_id
       WHERE membership.user_id = $1
       ORDER BY membership.joined_at DESC`,
      [userId],
    )
    return result.rows
  })
}

export async function listRecentCommunityPosts(): Promise<CommunityPost[]> {
  const sql = getSql()
  const rows = await sql`
    SELECT post.id, post.user_id, post.content, post.created_at, post.language,
           CASE WHEN post.is_anonymous THEN NULL ELSE app_user.display_name END AS display_name
    FROM public.community_posts AS post
    LEFT JOIN public.users AS app_user ON app_user.id = post.user_id
    WHERE post.status = 'approved'
    ORDER BY post.created_at DESC
    LIMIT 10
  `
  const parsedRows = z.array(z.object({
    id: z.string(),
    user_id: z.string().nullable(),
    content: z.string(),
    created_at: z.string(),
    language: z.string(),
    display_name: z.string().nullable(),
  })).parse(rows)
  return parsedRows.map(({ display_name, ...post }) => ({
    ...post,
    users: display_name ? { display_name } : null,
  }))
}

async function createGroup(
  client: PoolClient,
  userId: string,
  input: { name: string; description?: string | null; location?: string | null; causeId?: string | null },
) {
  const groupResult = await client.query<CommunityGroup>(
    `INSERT INTO public.community_groups (name, description, location, cause_id, created_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, description, location, cause_id, created_by, member_count, active, created_at`,
    [input.name, input.description ?? null, input.location ?? null, input.causeId ?? null, userId],
  )
  const group = groupResult.rows[0]
  if (!group) throw new Error('Neon did not return the created community group.')

  await client.query(
    `INSERT INTO public.community_memberships (group_id, user_id, role)
     VALUES ($1, $2, 'admin')`,
    [group.id, userId],
  )

  return group
}

export function createCommunityGroup(
  userId: string,
  input: { name: string; description?: string | null; location?: string | null; causeId?: string | null },
) {
  return withUserContext(userId, (client) => createGroup(client, userId, input))
}

export function joinCommunityGroup(groupId: string, userId: string) {
  return withUserContext(userId, async (client) => {
    const membershipResult = await client.query<CommunityMembership>(
      `INSERT INTO public.community_memberships (group_id, user_id, role)
       SELECT id, $2, 'member'
       FROM public.community_groups
       WHERE id = $1 AND active = true
       ON CONFLICT (group_id, user_id) DO NOTHING
       RETURNING id, group_id, user_id, role, joined_at`,
      [groupId, userId],
    )

    const membership = membershipResult.rows[0]
    if (membership) {
      await client.query(
        `UPDATE public.community_groups
         SET member_count = member_count + 1
         WHERE id = $1`,
        [groupId],
      )
      return membership
    }

    const existingResult = await client.query<CommunityMembership>(
      `SELECT membership.id, membership.group_id, membership.user_id, membership.role, membership.joined_at
       FROM public.community_memberships AS membership
       JOIN public.community_groups AS community
         ON community.id = membership.group_id AND community.active = true
       WHERE membership.group_id = $1 AND membership.user_id = $2`,
      [groupId, userId],
    )
    return existingResult.rows[0] ?? null
  })
}

export function updateCommunityGroup(
  userId: string,
  input: { id: string; name?: string; description?: string | null; location?: string | null; active?: boolean },
) {
  return withUserContext(userId, async (client) => {
    const result = await client.query<CommunityGroup>(
      `UPDATE public.community_groups
       SET name = COALESCE($2, name),
           description = CASE WHEN $3::boolean THEN $4 ELSE description END,
           location = CASE WHEN $5::boolean THEN $6 ELSE location END,
           active = COALESCE($7, active)
       WHERE id = $1 AND created_by = $8
       RETURNING id, name, description, location, cause_id, created_by, member_count, active, created_at`,
      [
        input.id,
        input.name ?? null,
        Object.hasOwn(input, 'description'),
        input.description ?? null,
        Object.hasOwn(input, 'location'),
        input.location ?? null,
        input.active ?? null,
        userId,
      ],
    )
    return result.rows[0] ?? null
  })
}

export function deleteCommunityGroup(groupId: string, userId: string) {
  return withUserContext(userId, async (client) => {
    const result = await client.query(
      `DELETE FROM public.community_groups
       WHERE id = $1 AND created_by = $2
       RETURNING id`,
      [groupId, userId],
    )
    return result.rowCount === 1
  })
}
