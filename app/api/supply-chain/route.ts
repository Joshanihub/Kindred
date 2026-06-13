import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole } from '@/lib/api-security'
import { z } from 'zod'

const supplyChainSchema = z.object({
  donation_id: z.string().uuid(),
  from_entity: z.string().trim().min(2).max(160),
  from_user_id: z.string().uuid().optional().nullable(),
  to_entity: z.string().trim().min(2).max(160),
  to_user_id: z.string().uuid().optional().nullable(),
  to_location: z.string().trim().max(180).optional().nullable(),
  supply_type: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().positive(),
  verification_photo_url: z.string().url().optional().nullable(),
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
    const donation_id = searchParams.get('donation_id')

    const { data, error } = await supabase
      .from('supply_chain_transactions')
      .select('*')
      .eq('donation_id', donation_id)
      .order('timestamp', { ascending: false })

    if (error) throw error

    return NextResponse.json({ transactions: data || [] })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-chain', context: 'Error fetching supply chain:' })
    return NextResponse.json(
      { error: 'Failed to fetch supply chain' },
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
    const limited = await rateLimit(request, 'supply-chain:post', 30)
    if (limited) return limited

    const auth = await requireRole(request, supabase, ['admin', 'moderator'])
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, supplyChainSchema)
    if (parsed.error || !parsed.data) return parsed.error
    const { donation_id, from_entity, from_user_id, to_entity, to_user_id, to_location, supply_type, quantity, verification_photo_url } = parsed.data

    const { data, error } = await supabase
      .from('supply_chain_transactions')
      .insert([{
        donation_id,
        from_entity,
        from_user_id,
        to_entity,
        to_user_id,
        to_location,
        supply_type,
        quantity,
        verification_photo_url,
        gps_verification: {
          timestamp: new Date()
        }
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ transaction: data?.[0] }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-chain', context: 'Error in supply chain:' })
    return NextResponse.json(
      { error: 'Failed to process supply chain' },
      { status: 500 }
    )
  }
}
