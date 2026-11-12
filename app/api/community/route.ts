import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { errorLogger } from '@/lib/error-logger'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import {
  createCommunityGroup,
  deleteCommunityGroup,
  getCommunityGroup,
  joinCommunityGroup,
  listCommunityGroups,
  listCommunityMembers,
  listRecentCommunityPosts,
  listUserCommunityGroups,
  updateCommunityGroup,
} from '@/lib/db/community'
import { parseJson, rateLimit } from '@/lib/api-security'

const uuidSchema = z.string().uuid()

const communityActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(2000).optional().nullable(),
    location: z.string().trim().max(180).optional().nullable(),
    causeId: uuidSchema.optional().nullable(),
  }),
  z.object({
    action: z.literal('join'),
    groupId: uuidSchema,
  }),
])

const updateCommunitySchema = z.object({
  id: uuidSchema,
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  location: z.string().trim().max(180).optional().nullable(),
  active: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 1, 'At least one field to update is required.')

const deleteCommunitySchema = z.object({ id: uuidSchema })

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'community:get', 30)
    if (limited) return limited

    const query = request.nextUrl.searchParams
    const groupId = query.get('groupId')
    const requestedUserId = query.get('userId')
    const view = query.get('view')

    if (groupId) {
      const parsedId = uuidSchema.safeParse(groupId)
      if (!parsedId.success) return NextResponse.json({ error: 'Invalid group ID' }, { status: 400 })

      const group = await getCommunityGroup(parsedId.data)
      if (!group) return NextResponse.json({ error: 'Community group not found' }, { status: 404 })

      const user = await getCurrentApplicationUser()
      const canModerate = user?.role === 'admin' || user?.role === 'moderator'
      const members = await listCommunityMembers(parsedId.data, user?.id ?? null, canModerate)
      return NextResponse.json({ ...group, members })
    }

    if (view !== null) {
      if (view !== 'posts') return NextResponse.json({ error: 'Invalid community view' }, { status: 400 })
      return NextResponse.json({ posts: await listRecentCommunityPosts() })
    }

    if (requestedUserId) {
      const parsedId = uuidSchema.safeParse(requestedUserId)
      if (!parsedId.success) return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 })

      const user = await getCurrentApplicationUser()
      if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      if (parsedId.data !== user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

      return NextResponse.json(await listUserCommunityGroups(user.id))
    }

    return NextResponse.json(await listCommunityGroups())
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'community', method: 'GET' })
    return NextResponse.json({ error: 'Unable to load community data' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'community:post', 30)
    if (limited) return limited

    const parsed = await parseJson(request, communityActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (parsed.data.action === 'create') {
      const group = await createCommunityGroup(user.id, parsed.data)
      return NextResponse.json(group, { status: 201 })
    }

    const membership = await joinCommunityGroup(parsed.data.groupId, user.id)
    if (!membership) return NextResponse.json({ error: 'Community group not found' }, { status: 404 })
    return NextResponse.json(membership, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'community', method: 'POST' })
    return NextResponse.json({ error: 'Unable to update community membership' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'community:patch', 20)
    if (limited) return limited

    const parsed = await parseJson(request, updateCommunitySchema)
    if (parsed.error || !parsed.data) return parsed.error

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const group = await updateCommunityGroup(user.id, parsed.data)
    if (!group) return NextResponse.json({ error: 'Community group not found' }, { status: 404 })
    return NextResponse.json(group)
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'community', method: 'PATCH' })
    return NextResponse.json({ error: 'Unable to update community group' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'community:delete', 20)
    if (limited) return limited

    const parsed = await parseJson(request, deleteCommunitySchema)
    if (parsed.error || !parsed.data) return parsed.error

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const deleted = await deleteCommunityGroup(parsed.data.id, user.id)
    if (!deleted) return NextResponse.json({ error: 'Community group not found' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'community', method: 'DELETE' })
    return NextResponse.json({ error: 'Unable to delete community group' }, { status: 500 })
  }
}
