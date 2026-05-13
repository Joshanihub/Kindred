import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // requests or translators
    const user_id = searchParams.get('user_id')

    if (endpoint === 'requests') {
      const { data, error } = await supabase
        .from('translation_requests')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ requests: data || [] })
    }

    if (endpoint === 'translators') {
      const { data, error } = await supabase
        .from('volunteer_translators')
        .select('*')
        .eq('verified', true)

      if (error) throw error
      return NextResponse.json({ translators: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching translations:', error)
    return NextResponse.json(
      { error: 'Failed to fetch translations' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // request_translation or register_translator
      user_id,
      document_type,
      source_language,
      target_language,
      document_url,
      document_content,
      is_urgent,
      languages,
      expertise_areas
    } = await request.json()

    if (action === 'request_translation') {
      const { data, error } = await supabase
        .from('translation_requests')
        .insert([{
          user_id,
          document_type,
          source_language,
          target_language,
          document_url,
          document_content,
          is_urgent: is_urgent || false,
          status: 'pending'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ request: data?.[0] }, { status: 201 })
    }

    if (action === 'register_translator') {
      const { data, error } = await supabase
        .from('volunteer_translators')
        .insert([{
          user_id,
          languages,
          expertise_areas
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ translator: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in translations:', error)
    return NextResponse.json(
      { error: 'Failed to process translation request' },
      { status: 500 }
    )
  }
}
