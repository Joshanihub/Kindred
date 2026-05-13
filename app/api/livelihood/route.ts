import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // businesses, mentors, equipment
    const user_id = searchParams.get('user_id')

    if (endpoint === 'businesses') {
      const { data, error } = await supabase
        .from('business_profiles')
        .select('*')
        .eq('status', 'active')

      if (error) throw error
      return NextResponse.json({ businesses: data || [] })
    }

    if (endpoint === 'mentors') {
      const { data, error } = await supabase
        .from('business_mentors')
        .select('*')
        .eq('willing_to_mentor', true)

      if (error) throw error
      return NextResponse.json({ mentors: data || [] })
    }

    if (endpoint === 'equipment') {
      const { data, error } = await supabase
        .from('equipment_lending_library')
        .select('*')
        .eq('status', 'available')

      if (error) throw error
      return NextResponse.json({ equipment: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching livelihood data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch livelihood data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // create_business, apply_microfinance, borrow_equipment, register_mentor
      user_id,
      business_name,
      business_type,
      description,
      location,
      business_id,
      amount_requested,
      purpose,
      loan_term_months,
      equipment_id,
      borrow_duration_days,
      expertise_areas
    } = await request.json()

    if (action === 'create_business') {
      const { data, error } = await supabase
        .from('business_profiles')
        .insert([{
          user_id,
          business_name,
          business_type,
          description,
          location,
          status: 'planning'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ business: data?.[0] }, { status: 201 })
    }

    if (action === 'apply_microfinance') {
      const { data, error } = await supabase
        .from('microfinance_requests')
        .insert([{
          business_id,
          amount_requested,
          purpose,
          loan_term_months,
          status: 'submitted'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ request: data?.[0] }, { status: 201 })
    }

    if (action === 'borrow_equipment') {
      const { data, error } = await supabase
        .from('equipment_loans')
        .insert([{
          equipment_id,
          user_id,
          borrowed_date: new Date()
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ loan: data?.[0] }, { status: 201 })
    }

    if (action === 'register_mentor') {
      const { data, error } = await supabase
        .from('business_mentors')
        .insert([{
          user_id,
          expertise_areas,
          willing_to_mentor: true
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ mentor: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in livelihood:', error)
    return NextResponse.json(
      { error: 'Failed to process livelihood request' },
      { status: 500 }
    )
  }
}
