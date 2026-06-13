import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { fetchGdacsCrises, fetchReliefWebCrises } from '@/lib/crisis-data-providers'
import { z } from 'zod'

const createCrisisAlertSchema = z.object({
  action: z.literal('create_alert').optional(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5000),
  severity_level: z.enum(['blue', 'yellow', 'red']),
  location_name: z.string().trim().min(2).max(180),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  crisis_type: z.string().trim().min(2).max(80),
})

const subscribeSchema = z.object({
  action: z.literal('subscribe'),
  crisis_id: z.string().uuid().optional().nullable(),
  region: z.string().trim().min(2).max(180).optional().nullable(),
  notification_preference: z.enum(['all', 'urgent_only', 'none']).default('all'),
  distance_preference: z.coerce.number().int().min(1).max(1000).default(100),
}).refine((value) => value.crisis_id || value.region, {
  message: 'A crisis_id or region is required',
})

const crisisPostSchema = z.union([subscribeSchema, createCrisisAlertSchema])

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
    const status = searchParams.get('status') || 'active'
    const severity = searchParams.get('severity')
    const source = searchParams.get('source')

    if (source === 'reliefweb') {
      const alerts = await fetchReliefWebCrises(Number(searchParams.get('limit') || 20))
      return NextResponse.json({ alerts })
    }

    if (source === 'gdacs') {
      const alerts = await fetchGdacsCrises(Number(searchParams.get('limit') || 20))
      return NextResponse.json({ alerts })
    }

    if (source === 'external') {
      const [reliefWeb, gdacs] = await Promise.all([
        fetchReliefWebCrises(10),
        fetchGdacsCrises(10),
      ])
      return NextResponse.json({ alerts: [...gdacs, ...reliefWeb] })
    }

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
    errorLogger.logServerError(error, { endpoint: 'crisis-alerts', context: 'Error fetching crisis alerts:' })
    return NextResponse.json(
      { error: 'Failed to fetch crisis alerts' },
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
    const limited = await rateLimit(request, 'crisis-alerts:post', 20)
    if (limited) return limited

    const parsed = await parseJson(request, crisisPostSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'subscribe') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('user_crisis_subscriptions')
        .insert([{
          user_id: auth.user.id,
          crisis_id: parsed.data.crisis_id,
          region: parsed.data.region,
          notification_preference: parsed.data.notification_preference,
          distance_preference: parsed.data.distance_preference,
        }])
        .select()

      if (error) throw error

      return NextResponse.json({ subscription: data?.[0] }, { status: 201 })
    }

    const auth = await requireRole(request, supabase, ['admin', 'moderator'])
    if (auth.error || !auth.user) return auth.error

    const { title, description, severity_level, location_name, latitude, longitude, crisis_type } = parsed.data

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
        created_by: auth.user.id
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ alert: data?.[0] }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'crisis-alerts', context: 'Error creating crisis alert:' })
    return NextResponse.json(
      { error: 'Failed to create crisis alert' },
      { status: 500 }
    )
  }
}

const updateCrisisAlertSchema = createCrisisAlertSchema.partial().extend({
  id: z.string().uuid()
});

export async function PATCH(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  
  try {
    const limited = await rateLimit(request, 'crisis-alerts:patch', 20)
    if (limited) return limited

    const parsed = await parseJson(request, updateCrisisAlertSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const auth = await requireRole(request, supabase, ['admin', 'moderator'])
    if (auth.error || !auth.user) return auth.error

    const { id, ...updateData } = parsed.data;

    const { data, error } = await supabase
      .from('crisis_alerts')
      .update(updateData)
      .eq('id', id)
      .select()

    if (error) throw error

    return NextResponse.json({ alert: data?.[0] })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'crisis-alerts', context: 'Error updating crisis alert:' })
    return NextResponse.json(
      { error: 'Failed to update crisis alert' },
      { status: 500 }
    )
  }
}

const deleteCrisisAlertSchema = z.object({
  id: z.string().uuid()
});

export async function DELETE(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  
  try {
    const limited = await rateLimit(request, 'crisis-alerts:delete', 20)
    if (limited) return limited

    const parsed = await parseJson(request, deleteCrisisAlertSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const auth = await requireRole(request, supabase, ['admin', 'moderator'])
    if (auth.error || !auth.user) return auth.error

    const { error } = await supabase
      .from('crisis_alerts')
      .delete()
      .eq('id', parsed.data.id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'crisis-alerts', context: 'Error deleting crisis alert:' })
    return NextResponse.json(
      { error: 'Failed to delete crisis alert' },
      { status: 500 }
    )
  }
}
