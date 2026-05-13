import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // routes, checkpoints, danger_zones

    if (endpoint === 'routes') {
      const { data, error } = await supabase
        .from('safe_routes')
        .select('*')
        .eq('verified', true)

      if (error) throw error
      return NextResponse.json({ routes: data || [] })
    }

    if (endpoint === 'checkpoints') {
      const { data, error } = await supabase
        .from('checkpoint_data')
        .select('*')

      if (error) throw error
      return NextResponse.json({ checkpoints: data || [] })
    }

    if (endpoint === 'danger_zones') {
      const { data, error } = await supabase
        .from('danger_zone_reports')
        .select('*')
        .eq('verified', true)

      if (error) throw error
      return NextResponse.json({ zones: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching routes:', error)
    return NextResponse.json(
      { error: 'Failed to fetch routes' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // report_route, report_checkpoint, report_danger
      start_location,
      end_location,
      geojson_path,
      description,
      difficulty_level,
      estimated_hours,
      user_id,
      location_name,
      latitude,
      longitude,
      checkpoint_type,
      safety_level,
      danger_type,
      radius_km,
      severity_level
    } = await request.json()

    if (action === 'report_route') {
      const { data, error } = await supabase
        .from('safe_routes')
        .insert([{
          start_location,
          end_location,
          geojson_path,
          description,
          difficulty_level,
          estimated_hours,
          created_by: user_id
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ route: data?.[0] }, { status: 201 })
    }

    if (action === 'report_checkpoint') {
      const { data, error } = await supabase
        .from('checkpoint_data')
        .insert([{
          location_name,
          latitude,
          longitude,
          checkpoint_type,
          safety_level
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ checkpoint: data?.[0] }, { status: 201 })
    }

    if (action === 'report_danger') {
      const { data, error } = await supabase
        .from('danger_zone_reports')
        .insert([{
          latitude,
          longitude,
          radius_km,
          danger_type,
          severity_level,
          reported_by: user_id
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ danger_zone: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in routes:', error)
    return NextResponse.json(
      { error: 'Failed to process routes request' },
      { status: 500 }
    )
  }
}
