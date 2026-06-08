import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser, requireRole } from '@/lib/api-security'
import { z } from 'zod'

const adminActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('get_analytics'),
    metric_type: z.enum(['campaigns', 'users', 'donations', 'impact']).optional(),
    date_range: z.enum(['day', 'week', 'month', 'year']).optional().default('month'),
  }),
  z.object({
    action: z.literal('flag_content'),
    content_id: z.string().uuid(),
    content_type: z.enum(['post', 'comment', 'user', 'campaign']),
    reason: z.string().trim().min(5).max(500),
  }),
  z.object({
    action: z.literal('approve_mentor'),
    mentor_id: z.string().uuid(),
    specializations: z.array(z.string().trim()).max(10).optional(),
  }),
  z.object({
    action: z.literal('create_campaign'),
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().max(5000),
    category: z.string().trim().min(2).max(80),
    status: z.enum(['draft', 'published', 'archived']).optional().default('draft'),
  }),
  z.object({
    action: z.literal('moderate_post'),
    post_id: z.string().uuid(),
    moderation_action: z.enum(['approve', 'reject', 'flag', 'remove']),
    reason: z.string().trim().max(500).optional(),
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
    const limited = await rateLimit(request, 'admin:get', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    // Check if user has admin role
    const isAdmin = await requireRole(request, supabase, ['admin'])
    if (isAdmin.error) return isAdmin.error

    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // campaigns, users, flagged_content, mentors_pending

    if (endpoint === 'campaigns') {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ campaigns: data || [] })
    }

    if (endpoint === 'flagged_content') {
      const { data, error } = await supabase
        .from('moderation_flags')
        .select('*')
        .eq('resolved', false)
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ flagged: data || [] })
    }

    if (endpoint === 'mentors_pending') {
      const { data, error } = await supabase
        .from('business_mentors')
        .select('*, user:auth.users(id, email)')
        .eq('verified', false)
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ pending_mentors: data || [] })
    }

    if (endpoint === 'users') {
      const { data, error } = await supabase
        .from('user_crisis_subscriptions')
        .select('*, users:auth.users(id, email)')
        .order('created_at', { ascending: false })
        .limit(100)

      if (error) throw error
      return NextResponse.json({ users: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error in admin GET:', error)
    return NextResponse.json(
      { error: 'Failed to fetch admin data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'admin:post', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    // Check if user has admin role
    const isAdmin = await requireRole(request, supabase, ['admin'])
    if (isAdmin.error) return isAdmin.error

    const body = await parseJson(request, adminActionSchema)
    const payload = adminActionSchema.parse(body)

    if (payload.action === 'create_campaign') {
      const { data, error } = await supabase
        .from('campaigns')
        .insert({
          title: payload.title,
          description: payload.description,
          category: payload.category,
          status: payload.status,
          created_by: auth.user.id,
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ campaign: data }, { status: 201 })
    }

    if (payload.action === 'flag_content') {
      const { data, error } = await supabase
        .from('moderation_flags')
        .insert({
          content_id: payload.content_id,
          content_type: payload.content_type,
          reason: payload.reason,
          flagged_by: auth.user.id,
          status: 'pending',
        })
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ flag: data }, { status: 201 })
    }

    if (payload.action === 'approve_mentor') {
      const { data, error } = await supabase
        .from('business_mentors')
        .update({
          verified: true,
          verified_at: new Date().toISOString(),
        })
        .eq('id', payload.mentor_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ mentor: data })
    }

    if (payload.action === 'moderate_post') {
      const { data, error } = await supabase
        .from('community_posts')
        .update({
          moderation_status: payload.moderation_action,
          moderation_reason: payload.reason || null,
          moderated_at: new Date().toISOString(),
          moderated_by: auth.user.id,
        })
        .eq('id', payload.post_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ post: data })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in admin POST:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 })
  }
}
