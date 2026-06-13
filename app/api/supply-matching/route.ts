import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { inngest } from '@/inngest/client'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const supplyListingSchema = z.object({
  supply_type: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().positive(),
  unit: z.string().trim().min(1).max(40),
  location_name: z.string().trim().min(2).max(180),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  urgency_level: z.string().trim().max(40).optional().nullable(),
  type: z.enum(['request', 'offer']),
})

const matchSchema = z.object({
  request_id: z.string().uuid(),
  offer_id: z.string().uuid(),
  quantity_matched: z.coerce.number().positive(),
})

const supplyUpdateSchema = z.object({
  supply_id: z.string().uuid(),
  status: z.enum(['open', 'available', 'matched', 'completed', 'cancelled']).optional(),
  quantity: z.coerce.number().positive().optional(),
  description: z.string().trim().max(2000).optional(),
})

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
    const type = searchParams.get('type') || 'requests' // requests or offers

    const isRequestList = type === 'requests'
    let query = supabase.from(isRequestList ? 'supply_requests' : 'supply_offers')
      .select('*')
      .eq('status', isRequestList ? 'open' : 'available')

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({
      [isRequestList ? 'requests' : 'offers']: data || []
    })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error fetching supplies:' })
    return NextResponse.json(
      { error: 'Failed to fetch supplies' },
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
    const limited = await rateLimit(request, 'supply-matching:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, supplyListingSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { supply_type, quantity, unit, location_name, latitude, longitude, description, urgency_level, type } = parsed.data

    const isRequest = type === 'request'
    const table = isRequest ? 'supply_requests' : 'supply_offers'
    const payload = {
      supply_type,
      quantity,
      unit,
      location_name,
      latitude,
      longitude,
      description,
      created_by: auth.user.id,
      ...(isRequest && { user_id: auth.user.id, urgency_level, status: 'open' }),
      ...(!isRequest && { supplier_id: auth.user.id, status: 'available' })
    }

    const { data, error } = await supabase
      .from(table)
      .insert([payload])
      .select()

    if (error) throw error

    // Phase 2: Trigger async matching job
    await inngest.send({
      name: 'supply.created',
      data: { crisis_id: data?.[0]?.crisis_id || 'global', supply_id: data?.[0]?.id }
    })

    return NextResponse.json({ item: data?.[0] }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error creating supply:' })
    return NextResponse.json(
      { error: 'Failed to create supply listing' },
      { status: 500 }
    )
  }
}

// Match supplies endpoint
export async function PUT(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'PUT',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const limited = await rateLimit(request, 'supply-matching:put', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, matchSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { request_id, offer_id, quantity_matched } = parsed.data

    const { data, error } = await supabase
      .from('supply_matches')
      .insert([{
        request_id,
        offer_id,
        quantity_matched,
        status: 'pending',
        matched_by: auth.user.id
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ match: data?.[0] })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error matching supplies:' })
    return NextResponse.json(
      { error: 'Failed to match supplies' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);

  try {
    const limited = await rateLimit(request, 'supply-matching:patch', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, supplyUpdateSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { supply_id, status, quantity, description } = parsed.data

    // Verify ownership (check both request and offer tables)
    const { data: requestData } = await supabase
      .from('supply_requests')
      .select('user_id')
      .eq('id', supply_id)
      .single()

    const { data: offerData } = await supabase
      .from('supply_offers')
      .select('supplier_id')
      .eq('id', supply_id)
      .single()

    const owner = requestData?.user_id || offerData?.supplier_id
    if (owner !== auth.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const updateData: Record<string, any> = {}
    if (status) updateData.status = status
    if (quantity) updateData.quantity = quantity
    if (description) updateData.description = description

    const table = requestData ? 'supply_requests' : 'supply_offers'
    const { data, error } = await supabase
      .from(table)
      .update(updateData)
      .eq('id', supply_id)
      .select()
      .single()

    if (error) throw error
    return NextResponse.json({ item: data })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error updating supply:' })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update supply' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);

  try {
    const limited = await rateLimit(request, 'supply-matching:delete', 10)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const { searchParams } = new URL(request.url)
    const supply_id = searchParams.get('id')

    if (!supply_id) {
      return NextResponse.json({ error: 'Missing id parameter' }, { status: 400 })
    }

    // Verify ownership
    const { data: requestData } = await supabase
      .from('supply_requests')
      .select('user_id')
      .eq('id', supply_id)
      .single()

    const { data: offerData } = await supabase
      .from('supply_offers')
      .select('supplier_id')
      .eq('id', supply_id)
      .single()

    const owner = requestData?.user_id || offerData?.supplier_id
    if (owner !== auth.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const table = requestData ? 'supply_requests' : 'supply_offers'
    const { error } = await supabase
      .from(table)
      .delete()
      .eq('id', supply_id)

    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error deleting supply:' })
    return NextResponse.json({ error: 'Failed to delete supply' }, { status: 500 })
  }
}
