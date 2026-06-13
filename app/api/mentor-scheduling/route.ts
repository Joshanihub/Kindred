import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const mentorScheduleActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('join_queue'),
    mentor_id: z.string().uuid().optional().nullable(),
    priority_level: z.string().trim().max(40).optional().nullable(),
    reason: z.string().trim().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal('set_availability'),
    mentor_id: z.string().uuid().optional().nullable(),
    day_of_week: z.coerce.number().int().min(0).max(6),
    start_time: z.string().trim().min(4).max(20),
    end_time: z.string().trim().min(4).max(20),
    languages_available: z.array(z.string().trim().min(2).max(40)).max(30).optional().default([]),
  }),
  z.object({
    action: z.literal('escalate'),
    queue_id: z.string().uuid(),
    escalation_reason: z.string().trim().min(5).max(2000),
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
    const endpoint = searchParams.get('endpoint') // queue or availability

    if (endpoint === 'queue') {
      const { data, error } = await supabase
        .from('mentor_queue')
        .select('*')
        .in('status', ['waiting', 'assigned'])
        .order('created_at', { ascending: true })

      if (error) throw error
      return NextResponse.json({ queue: data || [] })
    }

    if (endpoint === 'availability') {
      const mentor_id = searchParams.get('mentor_id')
      const { data, error } = await supabase
        .from('mentor_availability_slots')
        .select('*')
        .eq('mentor_id', mentor_id)

      if (error) throw error
      return NextResponse.json({ slots: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'mentor-scheduling', context: 'Error fetching mentor schedule:' })
    return NextResponse.json(
      { error: 'Failed to fetch mentor schedule' },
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
    const limited = await rateLimit(request, 'mentor-scheduling:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, mentorScheduleActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'join_queue') {
      const { data, error } = await supabase
        .from('mentor_queue')
        .insert([{
          mentee_id: auth.user.id,
          mentor_id: parsed.data.mentor_id,
          priority_level: parsed.data.priority_level,
          reason: parsed.data.reason,
          status: 'waiting',
          position_in_queue: 1,
          wait_time_estimate_minutes: 30
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ queue_item: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'set_availability') {
      const { data, error } = await supabase
        .from('mentor_availability_slots')
        .insert([{
          mentor_id: parsed.data.mentor_id || auth.user.id,
          day_of_week: parsed.data.day_of_week,
          start_time: parsed.data.start_time,
          end_time: parsed.data.end_time,
          languages_available: parsed.data.languages_available
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ slot: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'escalate') {
      const { data, error } = await supabase
        .from('mentor_escalations')
        .insert([{
          queue_id: parsed.data.queue_id,
          escalation_reason: parsed.data.escalation_reason,
          escalated_to_manager: true
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ escalation: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'mentor-scheduling', context: 'Error in mentor scheduling:' })
    return NextResponse.json(
      { error: 'Failed to process mentor scheduling' },
      { status: 500 }
    )
  }
}
