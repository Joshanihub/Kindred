import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'active'
    const severity = searchParams.get('severity')
    const latitude = searchParams.get('lat')
    const longitude = searchParams.get('lng')
    const radius = searchParams.get('radius') || '100'

    let query = supabase
      .from('crisis_alerts')
      .select('*')
      .eq('status', status)

    if (severity) {
      query = query.eq('severity_level', severity)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ alerts: data || [] })
  } catch (error) {
    console.error('Error fetching crisis alerts:', error)
    return NextResponse.json(
      { error: 'Failed to fetch crisis alerts' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const { 
      title, 
      description, 
      severity_level, 
      location_name,
      latitude,
      longitude,
      crisis_type,
      user_id
    } = await request.json()

    const { data, error } = await supabase
      .from('crisis_alerts')
      .insert([{
        title,
        description,
        severity_level,
        location_name,
        latitude,
        longitude,
        crisis_type,
        status: 'active',
        created_by: user_id
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ alert: data?.[0] }, { status: 201 })
  } catch (error) {
    console.error('Error creating crisis alert:', error)
    return NextResponse.json(
      { error: 'Failed to create crisis alert' },
      { status: 500 }
    )
  }
}
