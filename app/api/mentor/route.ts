import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// GET: Fetch mentors with filters
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const expertise = searchParams.get('expertise')
    const language = searchParams.get('language')
    const location = searchParams.get('location')
    const inCrisisMode = searchParams.get('crisis') === 'true'

    let query = supabase
      .from('mentors')
      .select('*')
      .eq('is_verified', true)

    if (expertise) {
      query = query.contains('expertise', [expertise])
    }

    if (language) {
      query = query.contains('languages', [language])
    }

    if (inCrisisMode) {
      query = query.eq('in_crisis_mode', true)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ mentors: data }, { status: 200 })
  } catch (error) {
    console.error('Error fetching mentors:', error)
    return NextResponse.json(
      { error: 'Failed to fetch mentors' },
      { status: 500 }
    )
  }
}

// POST: Create mentor profile
export async function POST(req: NextRequest) {
  try {
    const { userId, fullName, expertise, languages, city, country } = await req.json()

    const { data, error } = await supabase
      .from('mentors')
      .insert({
        user_id: userId,
        full_name: fullName,
        expertise,
        languages,
        city,
        country,
      })
      .select()

    if (error) throw error

    return NextResponse.json({ mentor: data[0] }, { status: 201 })
  } catch (error) {
    console.error('Error creating mentor:', error)
    return NextResponse.json(
      { error: 'Failed to create mentor profile' },
      { status: 500 }
    )
  }
}
