import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // therapists, groups, sessions
    const user_id = searchParams.get('user_id')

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
      const { data, error } = await supabase
        .from('therapy_sessions')
        .select('*')
        .eq('client_id', user_id)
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
  try {
    const {
      action, // register_therapist, book_session, join_group, schedule_session
      user_id,
      professional_credentials,
      specializations,
      languages_spoken,
      provides_crisis_support,
      therapist_id,
      session_type,
      scheduled_at,
      duration_minutes,
      group_id,
      group_name,
      support_topic,
      facilitator_id,
      language_codes,
      meeting_schedule_json
    } = await request.json()

    if (action === 'register_therapist') {
      const { data, error } = await supabase
        .from('therapist_profiles')
        .insert([{
          user_id,
          professional_credentials,
          specializations,
          languages_spoken,
          provides_crisis_support
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ therapist: data?.[0] }, { status: 201 })
    }

    if (action === 'book_session') {
      const { data, error } = await supabase
        .from('therapy_sessions')
        .insert([{
          therapist_id,
          client_id: user_id,
          session_type,
          scheduled_at,
          duration_minutes,
          status: 'scheduled'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ session: data?.[0] }, { status: 201 })
    }

    if (action === 'create_group') {
      const { data, error } = await supabase
        .from('peer_support_groups')
        .insert([{
          group_name,
          support_topic,
          language_codes,
          meeting_schedule_json,
          facilitator_id,
          status: 'active'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ group: data?.[0] }, { status: 201 })
    }

    if (action === 'join_group') {
      const { data, error } = await supabase
        .from('support_group_memberships')
        .insert([{
          group_id,
          user_id,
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
