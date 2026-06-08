import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const verificationRequestSchema = z.object({
  verification_type: z.string().trim().min(2).max(80),
  verified_documents: z.array(z.string().trim().min(1).max(500)).max(10).optional().default([]),
})

const badgeSchema = z.object({
  user_id: z.string().uuid(),
  badge_type: z.string().trim().min(2).max(80),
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
    const limited = await rateLimit(request, 'verification:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const user_id = searchParams.get('user_id')

    if (!user_id) {
      const { data, error } = await supabase
        .from('helper_badges')
        .select('*')
        .eq('verified', true)
        .order('verified_at', { ascending: false })

      if (error) throw error

      return NextResponse.json({ verifications: [], badges: data || [] })
    }

    const { data, error } = await supabase
      .from('helper_verification')
      .select('*')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })

    if (error) throw error

    const { data: badges } = await supabase
      .from('helper_badges')
      .select('*')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })

    return NextResponse.json({ 
      verifications: data || [],
      badges: badges || []
    })
  } catch (error) {
    console.error('Error fetching verifications:', error)
    return NextResponse.json(
      { error: 'Failed to fetch verifications' },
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
    const limited = await rateLimit(request, 'verification:post', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, verificationRequestSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { verification_type, verified_documents } = parsed.data

    const { data, error } = await supabase
      .from('helper_verification')
      .insert([{
        user_id: auth.user.id,
        verification_type,
        verified_documents,
        status: 'pending'
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ verification: data?.[0] }, { status: 201 })
  } catch (error) {
    console.error('Error creating verification:', error)
    return NextResponse.json(
      { error: 'Failed to create verification request' },
      { status: 500 }
    )
  }
}

// Award badge endpoint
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
    const limited = await rateLimit(request, 'verification:put', 20)
    if (limited) return limited

    const auth = await requireRole(request, supabase, ['admin', 'moderator'])
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, badgeSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { user_id, badge_type } = parsed.data

    const { data, error } = await supabase
      .from('helper_badges')
      .insert([{
        user_id,
        badge_type,
        verified: true,
        verified_at: new Date(),
        issued_by: auth.user.id
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ badge: data?.[0] })
  } catch (error) {
    console.error('Error awarding badge:', error)
    return NextResponse.json(
      { error: 'Failed to award badge' },
      { status: 500 }
    )
  }
}
