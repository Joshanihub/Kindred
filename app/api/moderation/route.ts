import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import {
  listModerationQueue,
  markModerationFlagReviewing,
  moderateCommunityContent,
  reportCommunityContent,
  resolveModerationFlag,
} from '@/lib/db/moderation'
import { errorLogger } from '@/lib/error-logger'
import { parseJson, rateLimit } from '@/lib/api-security'

const uuidSchema = z.string().uuid()
const contentTypeSchema = z.enum(['post', 'reply'])

const reportSchema = z.object({
  content_type: contentTypeSchema,
  content_id: uuidSchema,
  reason: z.string().trim().min(5).max(500),
}).strict()

const moderationActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('review_flag'), flag_id: uuidSchema }).strict(),
  z.object({
    action: z.literal('resolve_flag'),
    flag_id: uuidSchema,
    status: z.enum(['resolved', 'dismissed']),
    action_taken: z.string().trim().max(500).optional().nullable(),
  }).strict(),
  z.object({
    action: z.literal('moderate_content'),
    content_type: contentTypeSchema,
    content_id: uuidSchema,
    status: z.enum(['approved', 'rejected']),
    reason: z.string().trim().max(500).optional().nullable(),
  }).strict(),
])

function isModerator(role: string) {
  return role === 'admin' || role === 'moderator'
}

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'moderation:get', 30)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!isModerator(user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    return NextResponse.json({ flags: await listModerationQueue(user.id) })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'moderation', method: 'GET' })
    return NextResponse.json({ error: 'Unable to load moderation queue' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'moderation:report', 5, 60 * 60 * 1000)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = await parseJson(request, reportSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const flag = await reportCommunityContent(user.id, {
      contentType: parsed.data.content_type,
      contentId: parsed.data.content_id,
      reason: parsed.data.reason,
    })
    if (!flag) return NextResponse.json({ error: 'Approved content not found' }, { status: 404 })
    return NextResponse.json({ flag }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'moderation', method: 'POST' })
    return NextResponse.json({ error: 'Unable to submit content report' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'moderation:patch', 20)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!isModerator(user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const parsed = await parseJson(request, moderationActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const action = parsed.data
    if (action.action === 'review_flag') {
      const flag = await markModerationFlagReviewing(user.id, action.flag_id)
      if (!flag) return NextResponse.json({ error: 'Pending moderation flag not found' }, { status: 404 })
      return NextResponse.json({ flag })
    }

    if (action.action === 'resolve_flag') {
      const flag = await resolveModerationFlag(user.id, action.flag_id, action.status, action.action_taken ?? null)
      if (!flag) return NextResponse.json({ error: 'Open moderation flag not found' }, { status: 404 })
      return NextResponse.json({ flag })
    }

    const content = await moderateCommunityContent(user.id, {
      contentType: action.content_type,
      contentId: action.content_id,
      status: action.status,
      reason: action.reason ?? null,
    })
    if (!content) return NextResponse.json({ error: 'Community content not found' }, { status: 404 })
    return NextResponse.json({ content })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'moderation', method: 'PATCH' })
    return NextResponse.json({ error: 'Unable to update moderation status' }, { status: 500 })
  }
}