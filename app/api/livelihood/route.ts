import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const livelihoodActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_business'),
    business_name: z.string().trim().min(2).max(160),
    business_type: z.string().trim().min(2).max(120),
    description: z.string().trim().max(3000).optional().nullable(),
    location: z.string().trim().max(180).optional().nullable(),
  }),
  z.object({
    action: z.literal('apply_microfinance'),
    business_id: z.string().uuid(),
    amount_requested: z.coerce.number().positive().max(100_000),
    purpose: z.string().trim().min(5).max(2000),
    loan_term_months: z.coerce.number().int().positive().max(120),
  }),
  z.object({
    action: z.literal('borrow_equipment'),
    equipment_id: z.string().uuid(),
    borrow_duration_days: z.coerce.number().int().positive().max(365).optional().nullable(),
  }),
  z.object({
    action: z.literal('register_mentor'),
    expertise_areas: z.array(z.string().trim().min(2).max(120)).max(30).optional().default([]),
  }),
  z.object({
    action: z.literal('request_mentorship'),
    mentor_user_id: z.string().uuid(),
    business_id: z.string().uuid().optional().nullable(),
  }),
])

export async function GET(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'GET',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const limited = await rateLimit(request, 'livelihood:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // businesses, mentors, equipment
    if (endpoint === 'businesses') {
      const { data, error } = await supabase
        .from('business_profiles')
        .select('*')
        .in('status', ['planning', 'active'])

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

    if (endpoint === 'mine') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data: businesses, error: businessError } = await supabase
        .from('business_profiles')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })

      if (businessError) throw businessError

      const { data: loans, error: loanError } = await supabase
        .from('equipment_loans')
        .select('*, equipment:equipment_lending_library(*)')
        .eq('user_id', auth.user.id)
        .order('borrowed_date', { ascending: false })

      if (loanError) throw loanError

      return NextResponse.json({ businesses: businesses || [], equipment_loans: loans || [] })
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
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: request.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'POST',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const limited = await rateLimit(request, 'livelihood:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, livelihoodActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'create_business') {
      const { data, error } = await supabase
        .from('business_profiles')
        .insert([{
          user_id: auth.user.id,
          business_name: parsed.data.business_name,
          business_type: parsed.data.business_type,
          description: parsed.data.description,
          location: parsed.data.location,
          status: 'planning'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ business: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'apply_microfinance') {
      const { data, error } = await supabase
        .from('microfinance_requests')
        .insert([{
          business_id: parsed.data.business_id,
          amount_requested: parsed.data.amount_requested,
          purpose: parsed.data.purpose,
          loan_term_months: parsed.data.loan_term_months,
          status: 'submitted'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ request: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'borrow_equipment') {
      const { data, error } = await supabase
        .from('equipment_loans')
        .insert([{
          equipment_id: parsed.data.equipment_id,
          user_id: auth.user.id,
          borrowed_date: new Date()
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ loan: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'register_mentor') {
      const { data, error } = await supabase
        .from('business_mentors')
        .insert([{
          user_id: auth.user.id,
          expertise_areas: parsed.data.expertise_areas,
          willing_to_mentor: true
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ mentor: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'request_mentorship') {
      const { data, error } = await supabase
        .from('mentorship_relationships')
        .insert([{
          mentor_id: parsed.data.mentor_user_id,
          mentee_id: auth.user.id,
          business_id: parsed.data.business_id,
          status: 'active'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ relationship: data?.[0] }, { status: 201 })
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
