import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const status = request.nextUrl.searchParams.get('status') || 'active'
    const causeId = request.nextUrl.searchParams.get('causeId')
    const featured = request.nextUrl.searchParams.get('featured')

    let query = supabase
      .from('campaigns')
      .select('*, cause:causes(*)')

    if (status !== 'all') {
      query = query.eq('status', status)
    }

    if (causeId) {
      query = query.eq('cause_id', causeId)
    }

    if (featured) {
      query = query.eq('featured', featured === 'true')
    }

    const { data, error } = await query.order('featured', { ascending: false })

    if (error) {
      return NextResponse.json(
        { error: 'Failed to fetch campaigns' },
        { status: 500 }
      )
    }

    return NextResponse.json(data || [])
  } catch (error) {
    console.error('Fetch campaigns error:', error)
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

    const { causeId, title, description, goalAmount, imageUrl } = await request.json()

    if (!causeId || !title) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Verify user is authenticated (simplified - in production, verify JWT)
    const { data: { user }, error: userError } = await supabase.auth.getUser(
      auth.replace('Bearer ', '')
    )

    if (userError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const slug = title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '')

    const { data, error } = await supabase
      .from('campaigns')
      .insert({
        cause_id: causeId,
        title,
        slug: slug + '-' + Date.now(),
        description,
        goal_amount: goalAmount ? Math.round(goalAmount * 100) : null,
        image_url: imageUrl,
        created_by: user.id,
        status: 'active',
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to create campaign' },
        { status: 500 }
      )
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    console.error('Create campaign error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
