import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const routeActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('report_route'),
    start_location: z.string().trim().min(2).max(180),
    end_location: z.string().trim().min(2).max(180),
    geojson_path: z.any().optional().nullable(),
    description: z.string().trim().max(3000).optional().nullable(),
    difficulty_level: z.string().trim().max(40).optional().nullable(),
    estimated_hours: z.coerce.number().positive().max(720).optional().nullable(),
  }),
  z.object({
    action: z.literal('report_checkpoint'),
    location_name: z.string().trim().min(2).max(180),
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    checkpoint_type: z.string().trim().min(2).max(80),
    safety_level: z.string().trim().max(40).optional().nullable(),
  }),
  z.object({
    action: z.literal('report_danger'),
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    radius_km: z.coerce.number().positive().max(500),
    danger_type: z.string().trim().min(2).max(80),
    severity_level: z.string().trim().min(2).max(40),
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
    errorLogger.logServerError(error, { endpoint: 'safe-routes', context: 'Error fetching routes:' })
    return NextResponse.json(
      { error: 'Failed to fetch routes' },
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
    const limited = await rateLimit(request, 'safe-routes:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, routeActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'report_route') {
      const { data, error } = await supabase
        .from('safe_routes')
        .insert([{
          start_location: parsed.data.start_location,
          end_location: parsed.data.end_location,
          geojson_path: parsed.data.geojson_path,
          description: parsed.data.description,
          difficulty_level: parsed.data.difficulty_level,
          estimated_hours: parsed.data.estimated_hours,
          created_by: auth.user.id
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ route: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'report_checkpoint') {
      const { data, error } = await supabase
        .from('checkpoint_data')
        .insert([{
          location_name: parsed.data.location_name,
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          checkpoint_type: parsed.data.checkpoint_type,
          safety_level: parsed.data.safety_level
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ checkpoint: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'report_danger') {
      const { data, error } = await supabase
        .from('danger_zone_reports')
        .insert([{
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          radius_km: parsed.data.radius_km,
          danger_type: parsed.data.danger_type,
          severity_level: parsed.data.severity_level,
          reported_by: auth.user.id
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ danger_zone: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'safe-routes', context: 'Error in routes:' })
    return NextResponse.json(
      { error: 'Failed to process routes request' },
      { status: 500 }
    )
  }
}
