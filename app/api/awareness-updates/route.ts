import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const causeId = request.nextUrl.searchParams.get('causeId')
    const featured = request.nextUrl.searchParams.get('featured')
    const limit = request.nextUrl.searchParams.get('limit') || '10'

    let query = supabase
      .from('awareness_updates')
      .select('*, cause:causes(*)')
      .eq('verified', true)

    if (causeId) {
      query = query.eq('cause_id', causeId)
    }

    if (featured) {
      query = query.eq('featured', featured === 'true')
    }

    const { data, error } = await query
      .order('published_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(parseInt(limit))

    if (error) {
      return NextResponse.json(
        { error: 'Failed to fetch updates' },
        { status: 500 }
      )
    }

    return NextResponse.json(data || [])
  } catch (error) {
    console.error('Fetch updates error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get('authorization')

    if (!auth) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const {
      causeId,
      title,
      content,
      summary,
      sourceName,
      sourceUrl,
      impactMetric,
    } = await request.json()

    if (!causeId || !title || !content) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    const { data: { user }, error: userError } = await supabase.auth.getUser(
      auth.replace('Bearer ', '')
    )

    if (userError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Check if user is admin or moderator
    const { data: userProfile } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (!userProfile || !['admin', 'moderator'].includes(userProfile.role)) {
      return NextResponse.json(
        { error: 'Insufficient permissions' },
        { status: 403 }
      )
    }

    const { data, error } = await supabase
      .from('awareness_updates')
      .insert({
        cause_id: causeId,
        title,
        content,
        summary,
        source_name: sourceName,
        source_url: sourceUrl,
        impact_metric: impactMetric,
        verified: true,
        published_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to create update' },
        { status: 500 }
      )
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Create update error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
