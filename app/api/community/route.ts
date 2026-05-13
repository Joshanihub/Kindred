import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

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
    const { groupId, userId, action, name, description, location, causeId } =
      await request.json()

    if (action === 'create') {
      const { data, error } = await supabase
        .from('community_groups')
        .insert({
          name,
          description,
          location,
          cause_id: causeId,
          created_by: userId,
          member_count: 1,
          active: true,
        })
        .select()
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })

      // Add creator as admin
      await supabase.from('community_memberships').insert({
        group_id: data.id,
        user_id: userId,
        role: 'admin',
      })

      return NextResponse.json(data, { status: 201 })
    }

    if (action === 'join') {
      const { data, error } = await supabase
        .from('community_memberships')
        .insert({
          group_id: groupId,
          user_id: userId,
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
