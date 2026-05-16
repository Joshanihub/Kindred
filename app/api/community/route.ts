import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const communityActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(2000).optional().nullable(),
    location: z.string().trim().max(180).optional().nullable(),
    causeId: z.string().uuid().optional().nullable(),
  }),
  z.object({
    action: z.literal('join'),
    groupId: z.string().uuid(),
  }),
])

export async function GET(request: NextRequest) {
  try {
    const groupId = request.nextUrl.searchParams.get('groupId')
    const userId = request.nextUrl.searchParams.get('userId')

    if (groupId) {
      // Get group with members
      const { data, error } = await supabase
        .from('community_groups')
        .select(
          '*, members:community_memberships(*, user:users(id, display_name, avatar_url))'
        )
        .eq('id', groupId)
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    if (userId) {
      // Get user's groups
      const { data, error } = await supabase
        .from('community_memberships')
        .select('*, group:community_groups(*)')
        .eq('user_id', userId)

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data)
    }

    // Get all active groups
    const { data, error } = await supabase
      .from('community_groups')
      .select('*')
      .eq('active', true)
      .order('member_count', { ascending: false })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  } catch (error) {
    console.error('Community API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'community:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, communityActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'create') {
      const { data, error } = await supabase
        .from('community_groups')
        .insert({
          name: parsed.data.name,
          description: parsed.data.description,
          location: parsed.data.location,
          cause_id: parsed.data.causeId,
          created_by: auth.user.id,
          member_count: 1,
          active: true,
        })
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      // Add creator as admin
      await supabase.from('community_memberships').insert({
        group_id: data.id,
        user_id: auth.user.id,
        role: 'admin',
      })

      return NextResponse.json(data, { status: 201 })
    }

    if (parsed.data.action === 'join') {
      const { data, error } = await supabase
        .from('community_memberships')
        .insert({
          group_id: parsed.data.groupId,
          user_id: auth.user.id,
          role: 'member',
        })
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json(data, { status: 201 })
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Community POST error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
