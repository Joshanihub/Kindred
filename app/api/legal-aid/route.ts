import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // lawyers, resources, cases
    const user_id = searchParams.get('user_id')
    const specialization = searchParams.get('specialization')

    if (endpoint === 'lawyers') {
      let query = supabase
        .from('legal_professionals')
        .select('*')
        .eq('verified', true)

      if (specialization) {
        query = query.eq('specialization', specialization)
      }

      const { data, error } = await query

      if (error) throw error
      return NextResponse.json({ lawyers: data || [] })
    }

    if (endpoint === 'resources') {
      const { data, error } = await supabase
        .from('legal_resources')
        .select('*')

      if (error) throw error
      return NextResponse.json({ resources: data || [] })
    }

    if (endpoint === 'cases') {
      const { data, error } = await supabase
        .from('legal_cases')
        .select('*')
        .eq('client_id', user_id)

      if (error) throw error
      return NextResponse.json({ cases: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching legal data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch legal data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // open_case, register_lawyer
      user_id,
      lawyer_id,
      case_type,
      country_jurisdiction,
      urgency_level,
      description,
      documents_url,
      license_number,
      specialization,
      languages_spoken,
      provides_pro_bono,
      hourly_rate
    } = await request.json()

    if (action === 'open_case') {
      const { data, error } = await supabase
        .from('legal_cases')
        .insert([{
          client_id: user_id,
          lawyer_id,
          case_type,
          country_jurisdiction,
          urgency_level,
          description,
          documents_url,
          case_status: 'open'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ case: data?.[0] }, { status: 201 })
    }

    if (action === 'register_lawyer') {
      const { data, error } = await supabase
        .from('legal_professionals')
        .insert([{
          user_id,
          license_number,
          specialization,
          languages_spoken,
          provides_pro_bono,
          hourly_rate
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ lawyer: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in legal aid:', error)
    return NextResponse.json(
      { error: 'Failed to process legal aid request' },
      { status: 500 }
    )
  }
}
