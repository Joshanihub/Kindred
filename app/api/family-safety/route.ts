import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const familySafetyActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_connection'),
    family_member_id: z.string().uuid().optional(),
    relation_type: z.string().trim().min(2).max(80),
    member_name: z.string().trim().min(1).max(160),
    contact_info: z.string().trim().max(200).optional().nullable(),
  }),
  z.object({
    action: z.literal('create_checkin'),
    safety_level: z.enum(['safe', 'caution', 'danger', 'unknown']),
    location_name: z.string().trim().max(200).optional().nullable(),
    notes: z.string().trim().max(1000).optional().nullable(),
  }),
  z.object({
    action: z.literal('report_missing'),
    person_name: z.string().trim().min(2).max(160),
    last_seen_location: z.string().trim().max(200),
    last_seen_date: z.string().datetime().optional(),
    description: z.string().trim().max(2000),
    contact_person: z.string().trim().max(160),
  }),
])

export async function GET(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'GET',
    status: 'attempt',
    rlsEnforced: true,
  }))

  try {
    const limited = await rateLimit(request, 'family-safety:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // connections, checkins, missing

    if (endpoint === 'connections') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('family_connections')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ connections: data || [] })
    }

    if (endpoint === 'checkins') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('safety_checkins')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })
        .limit(50)

      if (error) throw error
      return NextResponse.json({ checkins: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching family safety data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch family safety data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'family-safety:post', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const body = await parseJson(request, familySafetyActionSchema)
    const payload = familySafetyActionSchema.parse(body)

    if (payload.action === 'create_connection') {
      const { data, error } = await supabase
        .from('family_connections')
        .insert({
          user_id: auth.user.id,
          family_member_id: payload.family_member_id || null,
          relation_type: payload.relation_type,
          member_name: payload.member_name,
          contact_info: payload.contact_info || null,
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ connection: data }, { status: 201 })
    }

    if (payload.action === 'create_checkin') {
      const { data, error } = await supabase
        .from('safety_checkins')
        .insert({
          user_id: auth.user.id,
          safety_level: payload.safety_level,
          location_name: payload.location_name || null,
          notes: payload.notes || null,
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ checkin: data }, { status: 201 })
    }

    if (payload.action === 'report_missing') {
      const { data, error } = await supabase
        .from('missing_person_reports')
        .insert({
          reported_by_user_id: auth.user.id,
          person_name: payload.person_name,
          last_seen_location: payload.last_seen_location,
          last_seen_date: payload.last_seen_date || null,
          description: payload.description,
          contact_person: payload.contact_person,
          status: 'active',
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ report: data }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in family safety POST:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 })
  }
}
