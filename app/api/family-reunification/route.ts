import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const familyActionSchema = z.discriminatedUnion('action', [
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
    status: z.string().trim().min(2).max(80),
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

export async function GET(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'GET',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // missing, safety, family
    if (endpoint === 'missing') {
      const { data, error } = await supabase
        .from('missing_persons')
        .select('*')
        .eq('status', 'missing')

      if (error) throw error
      return NextResponse.json({ missing_persons: data || [] })
    }

    if (endpoint === 'safety') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('safety_checkins')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ checkins: data || [] })
    }

    if (endpoint === 'family') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('family_connections')
        .select('*')
        .eq('user_id', auth.user.id)

      if (error) throw error
      return NextResponse.json({ family_members: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-reunification', context: 'Error fetching family data:' })
    return NextResponse.json(
      { error: 'Failed to fetch family data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'POST',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const limited = await rateLimit(request, 'family-reunification:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, familyActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const payload = parsed.data

    if (payload.action === 'report_missing') {
      const { data, error } = await supabase
        .from('missing_persons')
        .insert([{
          first_name: payload.first_name,
          last_name: payload.last_name,
          age: payload.age,
          gender: payload.gender,
          description: payload.description,
          last_seen_location: payload.last_seen_location,
          photo_url: payload.photo_url,
          reported_by_user_id: auth.user.id,
          status: 'missing'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ person: data?.[0] }, { status: 201 })
    }

    if (payload.action === 'checkin') {
      const { data, error } = await supabase
        .from('safety_checkins')
        .insert([{
          user_id: auth.user.id,
          status: payload.status,
          location: payload.location,
          message: payload.message,
          sent_via: payload.sent_via
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ checkin: data?.[0] }, { status: 201 })
    }

    if (payload.action === 'add_family') {
      const { data, error } = await supabase
        .from('family_connections')
        .insert([{
          user_id: auth.user.id,
          family_member_id: payload.family_member_id,
          relation: payload.relation
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ connection: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-reunification', context: 'Error in family reunification:' })
    return NextResponse.json(
      { error: 'Failed to process family request' },
      { status: 500 }
    )
  }
}
