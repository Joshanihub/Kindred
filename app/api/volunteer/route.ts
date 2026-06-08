import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { errorLogger } from '@/lib/error-logger'
import { z } from 'zod'

const volunteerActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(3000).optional().nullable(),
    location: z.string().trim().max(180).optional().nullable(),
    eventDate: z.string().datetime(),
    durationMinutes: z.coerce.number().int().positive().max(1440).optional().nullable(),
    neededVolunteers: z.coerce.number().int().positive().max(10000).optional().default(1),
    impactDescription: z.string().trim().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal('register'),
    eventId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('logHours'),
    registrationId: z.string().uuid(),
    hours: z.coerce.number().min(0).max(24),
  }),
])

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'volunteer:get', 30)
    if (limited) return limited

    const eventId = request.nextUrl.searchParams.get('eventId')
    const userId = request.nextUrl.searchParams.get('userId')
    const causeId = request.nextUrl.searchParams.get('causeId')

    if (eventId) {
      // Get event with registrations
      const { data, error } = await supabase
        .from('volunteer_events')
        .select(
          '*, cause:causes(*), registrations:volunteer_registrations(*, user:users(display_name))'
        )
        .eq('id', eventId)
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    if (userId) {
      // Get user's volunteer events
      const { data, error } = await supabase
        .from('volunteer_registrations')
        .select('*, event:volunteer_events(*, cause:causes(*))')
        .eq('user_id', userId)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    if (causeId) {
      // Get events by cause
      const { data, error } = await supabase
        .from('volunteer_events')
        .select('*, cause:causes(*)')
        .eq('cause_id', causeId)
        .order('event_date', { ascending: true })

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    // Get all upcoming events
    const { data, error } = await supabase
      .from('volunteer_events')
      .select('*, cause:causes(*)')
      .gte('event_date', new Date().toISOString())
      .order('event_date', { ascending: true })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'volunteer', method: 'GET' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'volunteer:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, volunteerActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'create') {
      const { data, error } = await supabase
        .from('volunteer_events')
        .insert({
          title: parsed.data.title,
          description: parsed.data.description,
          location: parsed.data.location,
          event_date: parsed.data.eventDate,
          duration_minutes: parsed.data.durationMinutes,
          needed_volunteers: parsed.data.neededVolunteers,
          impact_description: parsed.data.impactDescription,
          created_by: auth.user.id,
        })
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data, { status: 201 })
    }

    if (parsed.data.action === 'register') {
      // Check if already registered
      const { data: existing } = await supabase
        .from('volunteer_registrations')
        .select('id')
        .eq('event_id', parsed.data.eventId)
        .eq('user_id', auth.user.id)
        .single()

      if (existing) {
        return NextResponse.json(
          { error: 'Already registered for this event' },
          { status: 409 }
        )
      }

      const { data, error } = await supabase
        .from('volunteer_registrations')
        .insert({
          event_id: parsed.data.eventId,
          user_id: auth.user.id,
          status: 'registered',
        })
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      // Increment confirmed volunteers
      await supabase.rpc('increment_event_volunteers', { event_id: parsed.data.eventId })

      return NextResponse.json(data, { status: 201 })
    }

    if (parsed.data.action === 'logHours') {
      const { data, error } = await supabase
        .from('volunteer_registrations')
        .update({ hours_logged: parsed.data.hours, status: 'attended' })
        .eq('id', parsed.data.registrationId)
        .eq('user_id', auth.user.id)
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'volunteer', method: 'POST' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}
