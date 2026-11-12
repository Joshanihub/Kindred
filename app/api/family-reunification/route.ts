import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import {
  createFamilyConnection,
  createMissingPerson,
  createSafetyCheckin,
  listFamilyData,
  listMissingPersons,
} from '@/lib/db/family-safety'
import { parseJson, rateLimit } from '@/lib/api-security'
import { z } from 'zod'

const familyActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('search'),
    firstName: z.string().trim().min(2).max(80),
    lastName: z.string().trim().min(2).max(80),
    lastKnownLocation: z.string().trim().min(3).max(180),
    contactPhone: z.string().trim().max(40).optional(),
    contactEmail: z.string().trim().email().or(z.literal('')).optional(),
    relationship: z.string().trim().min(2).max(80),
    notes: z.string().trim().max(3000).optional(),
  }),
  z.object({
    action: z.literal('report_missing'),
    first_name: z.string().trim().min(1).max(80),
    last_name: z.string().trim().min(1).max(80),
    age: z.coerce.number().int().min(0).max(130).optional().nullable(),
    gender: z.string().trim().max(80).optional().nullable(),
    description: z.string().trim().max(3000).optional().nullable(),
    last_seen_location: z.string().trim().max(180).optional().nullable(),
    photo_url: z.string().url().optional().nullable(),
  }),
  z.object({
    action: z.literal('checkin'),
    status: z.enum(['safe', 'unsafe', 'needs_help', 'message']),
    location: z.string().trim().max(180).optional().nullable(),
    message: z.string().trim().max(1000).optional().nullable(),
    sent_via: z.enum(['web', 'sms', 'ussd']).optional().default('web'),
  }),
  z.object({
    action: z.literal('add_family'),
    family_member_id: z.string().uuid(),
    relation: z.string().trim().min(2).max(80),
  }),
])

const familyEndpointSchema = z.object({
  endpoint: z.enum(['missing', 'safety', 'family']),
}).strict()

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'family-reunification:get', 30)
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

    if (endpoint === 'safety') return NextResponse.json({ checkins: familyData.checkins })

    if (endpoint === 'family') return NextResponse.json({ family_members: familyData.family })

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-reunification', context: 'Error fetching family data:' })
    return NextResponse.json(
      { error: 'Family data is unavailable' },
      { status: error instanceof Error && error.message.includes('MEDICAL_RECORDS_ENCRYPTION_KEY') ? 503 : 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'family-reunification:post', 30)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const parsed = await parseJson(request, familyActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const payload = parsed.data

    if (payload.action === 'search') {
      const person = await createMissingPerson(user.id, {
        first_name: payload.firstName,
        last_name: payload.lastName,
        age: null,
        gender: null,
        description: payload.notes || null,
        last_seen_location: payload.lastKnownLocation,
        photo_url: null,
        reporter_contact_phone: payload.contactPhone || null,
        reporter_contact_email: payload.contactEmail || null,
        relationship: payload.relationship,
      })
      if (!person) return NextResponse.json({ error: 'Unable to submit family search' }, { status: 500 })
      return NextResponse.json({ person }, { status: 201 })
    }

    if (payload.action === 'report_missing') {
      const person = await createMissingPerson(user.id, {
        first_name: payload.first_name,
        last_name: payload.last_name,
        age: payload.age ?? null,
        gender: payload.gender ?? null,
        description: payload.description ?? null,
        last_seen_location: payload.last_seen_location ?? null,
        photo_url: payload.photo_url ?? null,
      })
      if (!person) return NextResponse.json({ error: 'Unable to submit missing-person report' }, { status: 500 })
      return NextResponse.json({ person }, { status: 201 })
    }

    if (payload.action === 'checkin') {
      const checkin = await createSafetyCheckin(user.id, {
        status: payload.status === 'unsafe' ? 'needs_help' : payload.status,
        location: payload.location,
        message: payload.message,
        sentVia: payload.sent_via ?? 'web',
      })
      if (!checkin) return NextResponse.json({ error: 'Unable to record safety check-in' }, { status: 500 })
      return NextResponse.json({ checkin }, { status: 201 })
    }

    if (payload.action === 'add_family') {
      const connection = await createFamilyConnection(user.id, payload.family_member_id, payload.relation)
      if (!connection) return NextResponse.json({ error: 'Unable to save family connection' }, { status: 500 })
      return NextResponse.json({ connection }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-reunification', context: 'Error in family reunification:' })
    if (error instanceof Error && error.message.includes('MEDICAL_RECORDS_ENCRYPTION_KEY')) {
      return NextResponse.json({ error: 'Family safety encryption is not configured' }, { status: 503 })
    }
    return NextResponse.json(
      { error: 'Failed to process family request' },
      { status: 500 }
    )
  }
}
