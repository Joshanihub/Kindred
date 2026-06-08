import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const mentalHealthActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('register_therapist'),
    professional_credentials: z.string().trim().min(2).max(1000),
    specializations: z.array(z.string().trim().min(2).max(120)).max(30).optional().default([]),
    languages_spoken: z.array(z.string().trim().min(2).max(40)).max(30).optional().default([]),
    provides_crisis_support: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal('book_session'),
    therapist_id: z.string().uuid(),
    session_type: z.string().trim().min(2).max(80),
    scheduled_at: z.string().datetime(),
    duration_minutes: z.coerce.number().int().positive().max(240),
  }),
  z.object({
    action: z.literal('create_group'),
    group_name: z.string().trim().min(2).max(160),
    support_topic: z.string().trim().min(2).max(160),
    facilitator_id: z.string().uuid().optional().nullable(),
    language_codes: z.array(z.string().trim().min(2).max(12)).max(30).optional().default(['en']),
    meeting_schedule_json: z.any().optional().nullable(),
  }),
  z.object({
    action: z.literal('join_group'),
    group_id: z.string().uuid(),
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
    const limited = await rateLimit(request, 'mental-health:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // therapists, groups, sessions
    if (endpoint === 'therapists') {
      const { data, error } = await supabase
        .from('therapist_profiles')
        .select('*')
        .eq('license_verified', true)

      if (error) throw error
      return NextResponse.json({ therapists: data || [] })
    }

    if (endpoint === 'groups') {
      const { data, error } = await supabase
        .from('peer_support_groups')
        .select('*')
        .eq('status', 'active')

      if (error) throw error
      return NextResponse.json({ groups: data || [] })
    }

    if (endpoint === 'sessions') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('therapy_sessions')
        .select('*')
        .eq('client_id', auth.user.id)
        .order('scheduled_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ sessions: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching mental health data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch mental health data' },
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
    const limited = await rateLimit(request, 'mental-health:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, mentalHealthActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'register_therapist') {
      const { data, error } = await supabase
        .from('therapist_profiles')
        .insert([{
          user_id: auth.user.id,
          professional_credentials: parsed.data.professional_credentials,
          specializations: parsed.data.specializations,
          languages_spoken: parsed.data.languages_spoken,
          provides_crisis_support: parsed.data.provides_crisis_support
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ therapist: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'book_session') {
      const { data, error } = await supabase
        .from('therapy_sessions')
        .insert([{
          therapist_id: parsed.data.therapist_id,
          client_id: auth.user.id,
          session_type: parsed.data.session_type,
          scheduled_at: parsed.data.scheduled_at,
          duration_minutes: parsed.data.duration_minutes,
          status: 'scheduled'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ session: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'create_group') {
      const { data, error } = await supabase
        .from('peer_support_groups')
        .insert([{
          group_name: parsed.data.group_name,
          support_topic: parsed.data.support_topic,
          language_codes: parsed.data.language_codes,
          meeting_schedule_json: parsed.data.meeting_schedule_json,
          facilitator_id: parsed.data.facilitator_id || auth.user.id,
          status: 'active'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ group: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'join_group') {
      const { data, error } = await supabase
        .from('support_group_memberships')
        .insert([{
          group_id: parsed.data.group_id,
          user_id: auth.user.id,
          status: 'active'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ membership: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in mental health:', error)
    return NextResponse.json(
      { error: 'Failed to process mental health request' },
      { status: 500 }
    )
  }
}
