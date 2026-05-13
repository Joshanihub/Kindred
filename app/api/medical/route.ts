import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // records, history
    const user_id = searchParams.get('user_id')

    if (endpoint === 'records') {
      const { data, error } = await supabase
        .from('medical_records')
        .select('*')
        .eq('user_id', user_id)

      if (error) throw error
      return NextResponse.json({ records: data?.[0] || null })
    }

    if (endpoint === 'history') {
      const { data, error } = await supabase
        .from('medical_history_events')
        .select('*')
        .eq('record_id', user_id)
        .order('event_date', { ascending: false })

      if (error) throw error
      return NextResponse.json({ history: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching medical data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch medical data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // create_record, add_history, grant_access
      user_id,
      blood_type,
      allergies,
      chronic_conditions,
      medications,
      emergency_contacts,
      record_id,
      event_type,
      event_date,
      description,
      provider_name,
      provider_location,
      documents,
      doctor_id,
      access_level,
      expires_at
    } = await request.json()

    if (action === 'create_record') {
      const { data, error } = await supabase
        .from('medical_records')
        .insert([{
          user_id,
          blood_type,
          allergies,
          chronic_conditions,
          medications,
          emergency_contacts,
          record_encrypted: true
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ record: data?.[0] }, { status: 201 })
    }

    if (action === 'add_history') {
      const { data, error } = await supabase
        .from('medical_history_events')
        .insert([{
          record_id,
          event_type,
          event_date: event_date || new Date(),
          description,
          provider_name,
          provider_location,
          documents
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ event: data?.[0] }, { status: 201 })
    }

    if (action === 'grant_access') {
      const { data, error } = await supabase
        .from('medical_access_grants')
        .insert([{
          record_id,
          doctor_id,
          access_level,
          expires_at: expires_at || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ grant: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in medical:', error)
    return NextResponse.json(
      { error: 'Failed to process medical request' },
      { status: 500 }
    )
  }
}
