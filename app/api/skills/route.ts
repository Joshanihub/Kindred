import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // classes or enrollments
    const category = searchParams.get('category')
    const user_id = searchParams.get('user_id')

    if (endpoint === 'classes') {
      let query = supabase
        .from('skill_classes')
        .select('*')
        .eq('status', 'active')

      if (category) {
        query = query.eq('skill_category', category)
      }

      const { data, error } = await query

      if (error) throw error
      return NextResponse.json({ classes: data || [] })
    }

    if (endpoint === 'enrollments') {
      const { data, error } = await supabase
        .from('skill_enrollments')
        .select('*, class:skill_classes(*)')
        .eq('user_id', user_id)

      if (error) throw error
      return NextResponse.json({ enrollments: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching skills:', error)
    return NextResponse.json(
      { error: 'Failed to fetch skills' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // create_class or enroll
      user_id,
      skill_category,
      skill_name,
      description,
      language_codes,
      level,
      max_participants,
      schedule_json,
      class_id
    } = await request.json()

    if (action === 'create_class') {
      const { data, error } = await supabase
        .from('skill_classes')
        .insert([{
          instructor_id: user_id,
          skill_category,
          skill_name,
          description,
          language_codes,
          level,
          max_participants,
          schedule_json,
          is_free: true,
          status: 'published'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ class: data?.[0] }, { status: 201 })
    }

    if (action === 'enroll') {
      const { data, error } = await supabase
        .from('skill_enrollments')
        .insert([{
          class_id,
          user_id,
          completion_status: 'enrolled'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ enrollment: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in skills:', error)
    return NextResponse.json(
      { error: 'Failed to process skills request' },
      { status: 500 }
    )
  }
}
