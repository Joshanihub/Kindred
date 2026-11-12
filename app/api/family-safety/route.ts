import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import {
  createFamilyConnection,
  createMissingPerson,
  createSafetyCheckin,
  deleteFamilyConnection,
  deleteMissingPerson,
  listFamilyData,
  listMissingPersons,
  updateFamilyConnection,
  updateMissingPerson,
} from '@/lib/db/family-safety'
import { parseJson, rateLimit } from '@/lib/api-security'
import { z } from 'zod'

const familySafetyActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('add_family'),
    family_member_id: z.string().uuid(),
    relation: z.string().trim().min(1).max(80),
  }),
  z.object({
    action: z.literal('checkin'),
    status: z.enum(['safe', 'needs_help']),
    location: z.string().trim().max(200).optional(),
    message: z.string().trim().max(500),
    sent_via: z.enum(['web', 'sms', 'ussd']).default('web'),
  }),
  z.object({
    action: z.literal('report_missing'),
    first_name: z.string().trim().min(1).max(100),
    last_name: z.string().trim().min(1).max(100),
    age: z.coerce.number().int().min(0).max(130).optional().nullable(),
    gender: z.string().trim().max(80).optional(),
    description: z.string().trim().max(3000).optional(),
    last_seen_location: z.string().trim().max(180).optional(),
    photo_url: z.string().url().optional().nullable(),
  }),
])

const familySafetyUpdateSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_family'),
    connection_id: z.string().uuid(),
    relation: z.string().trim().min(1).max(80).optional(),
  }),
  z.object({
    action: z.literal('update_missing'),
    missing_person_id: z.string().uuid(),
    status: z.enum(['active', 'found', 'resolved', 'reunited', 'closed']).optional(),
    description: z.string().trim().max(2000).optional(),
  }),
])

const familyEndpointSchema = z.object({
  endpoint: z.enum(['missing', 'safety', 'family']),
}).strict()

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'family-safety:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const parsedQuery = familyEndpointSchema.safeParse(Object.fromEntries(searchParams))
    if (!parsedQuery.success) {
      return NextResponse.json({ error: 'A valid endpoint is required' }, { status: 400 })
    }
    const endpoint = parsedQuery.data.endpoint

    if (endpoint === 'missing') {
      return NextResponse.json({ missing_persons: await listMissingPersons() })
    }

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const familyData = await listFamilyData(user.id)

    if (endpoint === 'safety') {
      return NextResponse.json({ checkins: familyData.checkins })
    }

    if (endpoint === 'family') {
      return NextResponse.json({ family_members: familyData.family })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-safety', context: 'Error fetching family safety data:' })
    return NextResponse.json(
      { error: 'Family safety data is unavailable' },
      { status: error instanceof Error && error.message.includes('MEDICAL_RECORDS_ENCRYPTION_KEY') ? 503 : 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'family-safety:post', 20)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = await parseJson(request, familySafetyActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const payload = parsed.data

    if (payload.action === 'add_family') {
      const familyConnection = await createFamilyConnection(user.id, payload.family_member_id, payload.relation)
      if (!familyConnection) return NextResponse.json({ error: 'Unable to save family connection' }, { status: 500 })
      return NextResponse.json({ family_connection: familyConnection }, { status: 201 })
    }

    if (payload.action === 'checkin') {
      const checkin = await createSafetyCheckin(user.id, {
        status: payload.status,
        location: payload.location,
        message: payload.message,
        sentVia: payload.sent_via ?? 'web',
      })
      if (!checkin) return NextResponse.json({ error: 'Unable to record safety check-in' }, { status: 500 })
      return NextResponse.json({ checkin }, { status: 201 })
    }

    if (payload.action === 'report_missing') {
      const person = await createMissingPerson(user.id, {
        first_name: payload.first_name,
        last_name: payload.last_name,
        age: payload.age ?? null,
        gender: payload.gender || null,
        description: payload.description || null,
        last_seen_location: payload.last_seen_location || null,
        photo_url: payload.photo_url || null,
      })
      if (!person) return NextResponse.json({ error: 'Unable to submit missing-person report' }, { status: 500 })
      return NextResponse.json({ missing_person: person }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-safety', context: 'Error in family safety POST:' })
    if (error instanceof Error && error.message.includes('MEDICAL_RECORDS_ENCRYPTION_KEY')) {
      return NextResponse.json({ error: 'Family safety encryption is not configured' }, { status: 503 })
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'family-safety:patch', 20)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = await parseJson(request, familySafetyUpdateSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const payload = parsed.data

    if (payload.action === 'update_family') {
      if (!payload.relation) return NextResponse.json({ error: 'A relation is required' }, { status: 400 })
      const familyConnection = await updateFamilyConnection(user.id, payload.connection_id, payload.relation)
      if (!familyConnection) return NextResponse.json({ error: 'Family connection not found' }, { status: 404 })
      return NextResponse.json({ family_connection: familyConnection })
    }

    if (payload.action === 'update_missing') {
      const status = payload.status === 'active' ? 'missing' : payload.status === 'resolved' ? 'reunited' : payload.status
      const person = await updateMissingPerson(user.id, payload.missing_person_id, {
        status,
        description: payload.description,
      })
      if (!person) return NextResponse.json({ error: 'Missing-person report not found' }, { status: 404 })
      return NextResponse.json({ missing_person: person })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-safety', context: 'Error in family safety PATCH:' })
    if (error instanceof Error && error.message.includes('MEDICAL_RECORDS_ENCRYPTION_KEY')) {
      return NextResponse.json({ error: 'Family safety encryption is not configured' }, { status: 503 })
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'family-safety:delete', 10)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(request.url)
    const parsedQuery = z.object({ type: z.enum(['connection', 'missing']), id: z.string().uuid() })
      .safeParse(Object.fromEntries(searchParams))
    if (!parsedQuery.success) return NextResponse.json({ error: 'A valid type and id are required' }, { status: 400 })

    const deleted = parsedQuery.data.type === 'connection'
      ? await deleteFamilyConnection(user.id, parsedQuery.data.id)
      : await deleteMissingPerson(user.id, parsedQuery.data.id)
    if (!deleted) return NextResponse.json({ error: 'Family safety record not found' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-safety', context: 'Error in family safety DELETE:' })
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 })
  }
}
