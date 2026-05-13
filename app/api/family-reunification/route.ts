import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // missing, safety, family
    const user_id = searchParams.get('user_id')

    if (endpoint === 'missing') {
      const { data, error } = await supabase
        .from('missing_persons')
        .select('*')
        .eq('status', 'missing')

      if (error) throw error
      return NextResponse.json({ missing_persons: data || [] })
    }

    if (endpoint === 'safety') {
      const { data, error } = await supabase
        .from('safety_checkins')
        .select('*')
        .eq('user_id', user_id)
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ checkins: data || [] })
    }

    if (endpoint === 'family') {
      const { data, error } = await supabase
        .from('family_connections')
        .select('*')
        .eq('user_id', user_id)

      if (error) throw error
      return NextResponse.json({ family_members: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching family data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch family data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // report_missing, checkin, add_family
      user_id,
      first_name,
      last_name,
      age,
      gender,
      description,
      last_seen_location,
      photo_url,
      status,
      location,
      message,
      family_member_id,
      relation
    } = await request.json()

    if (action === 'report_missing') {
      const { data, error } = await supabase
        .from('missing_persons')
        .insert([{
          first_name,
          last_name,
          age,
          gender,
          description,
          last_seen_location,
          photo_url,
          reported_by_user_id: user_id,
          status: 'missing'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ person: data?.[0] }, { status: 201 })
    }

    if (action === 'checkin') {
      const { data, error } = await supabase
        .from('safety_checkins')
        .insert([{
          user_id,
          status,
          location,
          message
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ checkin: data?.[0] }, { status: 201 })
    }

    if (action === 'add_family') {
      const { data, error } = await supabase
        .from('family_connections')
        .insert([{
          user_id,
          family_member_id,
          relation
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ connection: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in family reunification:', error)
    return NextResponse.json(
      { error: 'Failed to process family request' },
      { status: 500 }
    )
  }
}
