import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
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
    console.error('Volunteer API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      eventId,
      userId,
      action,
      title,
      description,
      location,
      eventDate,
      durationMinutes,
      neededVolunteers,
      impactDescription,
    } = await request.json()

    if (action === 'create') {
      const { data, error } = await supabase
        .from('volunteer_events')
        .insert({
          title,
          description,
          location,
          event_date: eventDate,
          duration_minutes: durationMinutes,
          needed_volunteers: neededVolunteers || 1,
          impact_description: impactDescription,
          created_by: userId,
        })
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data, { status: 201 })
    }

    if (action === 'register') {
      // Check if already registered
      const { data: existing } = await supabase
        .from('volunteer_registrations')
        .select('id')
        .eq('event_id', eventId)
        .eq('user_id', userId)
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
          event_id: eventId,
          user_id: userId,
          status: 'registered',
        })
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      // Increment confirmed volunteers
      await supabase.rpc('increment_event_volunteers', { event_id: eventId })

      return NextResponse.json(data, { status: 201 })
    }

    if (action === 'logHours') {
      const { registrationId, hours } = await request.json()

      const { data, error } = await supabase
        .from('volunteer_registrations')
        .update({ hours_logged: hours, status: 'attended' })
        .eq('id', registrationId)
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
    console.error('Volunteer POST error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
