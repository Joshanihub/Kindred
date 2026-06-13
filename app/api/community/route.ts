import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { errorLogger } from '@/lib/error-logger'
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
    const limited = await rateLimit(request, 'community:get', 30)
    if (limited) return limited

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
    errorLogger.logServerError(error, { endpoint: 'community', method: 'GET' })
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
    errorLogger.logServerError(error, { endpoint: 'community', method: 'POST' })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

const updateCommunitySchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  location: z.string().trim().max(180).optional().nullable(),
  active: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'community:patch', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, updateCommunitySchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { id, ...updateData } = parsed.data;

    const { data, error } = await supabase
      .from('community_groups')
      .update(updateData)
      .eq('id', id)
      .eq('created_by', auth.user.id) // Security: only creator can update
      .select()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to update community group' },
        { status: 500 }
      )
    }

    return NextResponse.json(data?.[0] || {})
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'community', method: 'PATCH' })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

const deleteCommunitySchema = z.object({
  id: z.string().uuid()
});

export async function DELETE(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'community:delete', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, deleteCommunitySchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { error } = await supabase
      .from('community_groups')
      .delete()
      .eq('id', parsed.data.id)
      .eq('created_by', auth.user.id) // Security: only creator can delete

    if (error) {
      return NextResponse.json(
        { error: 'Failed to delete community group' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'community', method: 'DELETE' })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
