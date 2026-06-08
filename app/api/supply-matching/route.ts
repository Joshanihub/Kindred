import { NextRequest, NextResponse } from 'next/server'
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
    console.error('Error fetching supplies:', error)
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
    console.error('Error creating supply:', error)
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
    console.error('Error matching supplies:', error)
    return NextResponse.json(
      { error: 'Failed to match supplies' },
      { status: 500 }
    )
  }
}
