import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const user_id = searchParams.get('user_id')

    const { data, error } = await supabase
      .from('helper_verification')
      .select('*')
      .eq('user_id', user_id)

    if (error) throw error

    const { data: badges } = await supabase
      .from('helper_badges')
      .select('*')
      .eq('user_id', user_id)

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
  try {
    const {
      user_id,
      verification_type,
      verified_documents
    } = await request.json()

    const { data, error } = await supabase
      .from('helper_verification')
      .insert([{
        user_id,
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
  try {
    const {
      user_id,
      badge_type,
      issuer_id
    } = await request.json()

    const { data, error } = await supabase
      .from('helper_badges')
      .insert([{
        user_id,
        badge_type,
        verified: true,
        verified_at: new Date(),
        issued_by: issuer_id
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
