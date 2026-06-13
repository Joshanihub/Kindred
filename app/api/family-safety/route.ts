import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const familySafetyActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('add_family'),
    family_member_id: z.string().trim().max(200),
    relation: z.string().trim().min(1).max(80),
  }),
  z.object({
    action: z.literal('checkin'),
    status: z.enum(['safe', 'needs_help']),
    location: z.string().trim().max(200).optional(),
    message: z.string().trim().max(500),
    sent_via: z.enum(['web', 'sms', 'ussd']).default('web'),
  }),
  z.object({
    action: z.literal('report_missing'),
    first_name: z.string().trim().min(1).max(100),
    last_name: z.string().trim().min(1).max(100),
    age: z.number().int().positive().max(150).optional().nullable(),
    gender: z.string().trim().max(50).optional(),
    description: z.string().trim().max(2000),
    last_seen_location: z.string().trim().max(200),
    photo_url: z.string().url().optional().nullable(),
  }),
])

const familySafetyUpdateSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_family'),
    connection_id: z.string().uuid(),
    relation: z.string().trim().min(1).max(80).optional(),
  }),
  z.object({
    action: z.literal('update_missing'),
    missing_person_id: z.string().uuid(),
    status: z.enum(['active', 'found', 'resolved']).optional(),
    description: z.string().trim().max(2000).optional(),
  }),
])

export async function GET(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'GET',
    status: 'attempt',
    rlsEnforced: true,
  }))

  try {
    const limited = await rateLimit(request, 'family-safety:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // missing, safety, family

    if (endpoint === 'missing') {
      // Public endpoint - no auth required
      const { data, error } = await supabase
        .from('missing_persons')
        .select('*')
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(100)

      if (error) throw error
      return NextResponse.json({ missing_persons: data || [] })
    }

    // Private endpoints - require auth
    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    if (endpoint === 'safety') {
      const { data, error } = await supabase
        .from('safety_checkins')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })
        .limit(50)

      if (error) throw error
      return NextResponse.json({ checkins: data || [] })
    }

    if (endpoint === 'family') {
      const { data, error } = await supabase
        .from('family_connections')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ family_members: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-safety', context: 'Error fetching family safety data:' })
    return NextResponse.json(
      { error: 'Failed to fetch family safety data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'family-safety:post', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, familySafetyActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const payload = parsed.data

    if (payload.action === 'add_family') {
      const { data, error } = await supabase
        .from('family_connections')
        .insert({
          user_id: auth.user.id,
          family_member_id: payload.family_member_id || null,
          relation: payload.relation,
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ family_connection: data }, { status: 201 })
    }

    if (payload.action === 'checkin') {
      const { data, error } = await supabase
        .from('safety_checkins')
        .insert({
          user_id: auth.user.id,
          status: payload.status,
          location: payload.location || null,
          message: payload.message,
          sent_via: payload.sent_via,
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ checkin: data }, { status: 201 })
    }

    if (payload.action === 'report_missing') {
      const { data, error } = await supabase
        .from('missing_persons')
        .insert({
          reported_by_user_id: auth.user.id,
          first_name: payload.first_name,
          last_name: payload.last_name,
          age: payload.age || null,
          gender: payload.gender || null,
          description: payload.description,
          last_seen_location: payload.last_seen_location,
          photo_url: payload.photo_url || null,
          status: 'active',
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ missing_person: data }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-safety', context: 'Error in family safety POST:' })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'family-safety:patch', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, familySafetyUpdateSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const payload = parsed.data

    if (payload.action === 'update_family') {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('family_connections')
        .select('user_id')
        .eq('id', payload.connection_id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { data, error } = await supabase
        .from('family_connections')
        .update({ relation: payload.relation })
        .eq('id', payload.connection_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ family_connection: data })
    }

    if (payload.action === 'update_missing') {
      // Verify ownership or admin
      const { data: existing, error: fetchError } = await supabase
        .from('missing_persons')
        .select('reported_by_user_id')
        .eq('id', payload.missing_person_id)
        .single()

      if (fetchError || existing?.reported_by_user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const updateData: Record<string, any> = {}
      if (payload.status) updateData.status = payload.status
      if (payload.description) updateData.description = payload.description

      const { data, error } = await supabase
        .from('missing_persons')
        .update(updateData)
        .eq('id', payload.missing_person_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ missing_person: data })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-safety', context: 'Error in family safety PATCH:' })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'family-safety:delete', 10)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') // connection or missing
    const id = searchParams.get('id')

    if (!type || !id) {
      return NextResponse.json({ error: 'Missing type or id parameter' }, { status: 400 })
    }

    if (type === 'connection') {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('family_connections')
        .select('user_id')
        .eq('id', id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('family_connections')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    if (type === 'missing') {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('missing_persons')
        .select('reported_by_user_id')
        .eq('id', id)
        .single()

      if (fetchError || existing?.reported_by_user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('missing_persons')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'family-safety', context: 'Error in family safety DELETE:' })
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 })
  }
}
