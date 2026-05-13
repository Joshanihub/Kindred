import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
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
    console.error('Error fetching mentor schedule:', error)
    return NextResponse.json(
      { error: 'Failed to fetch mentor schedule' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // join_queue, escalate
      mentee_id,
      mentor_id,
      priority_level,
      reason,
      day_of_week,
      start_time,
      end_time,
      languages_available,
      queue_id,
      escalation_reason
    } = await request.json()

    if (action === 'join_queue') {
      const { data, error } = await supabase
        .from('mentor_queue')
        .insert([{
          mentee_id,
          mentor_id,
          priority_level,
          reason,
          status: 'waiting',
          position_in_queue: 1,
          wait_time_estimate_minutes: 30
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ queue_item: data?.[0] }, { status: 201 })
    }

    if (action === 'set_availability') {
      const { data, error } = await supabase
        .from('mentor_availability_slots')
        .insert([{
          mentor_id,
          day_of_week,
          start_time,
          end_time,
          languages_available
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ slot: data?.[0] }, { status: 201 })
    }

    if (action === 'escalate') {
      const { data, error } = await supabase
        .from('mentor_escalations')
        .insert([{
          queue_id,
          escalation_reason,
          escalated_to_manager: true
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ escalation: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in mentor scheduling:', error)
    return NextResponse.json(
      { error: 'Failed to process mentor scheduling' },
      { status: 500 }
    )
  }
}
