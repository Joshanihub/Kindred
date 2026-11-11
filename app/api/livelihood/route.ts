import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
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

const livelihoodUpdateSchema = z.object({
  business_id: z.string().uuid().optional(),
  microfinance_id: z.string().uuid().optional(),
  loan_id: z.string().uuid().optional(),
  mentor_id: z.string().uuid().optional(),
  relationship_id: z.string().uuid().optional(),
  status: z.string().optional(),
  description: z.string().trim().max(3000).optional(),
  location: z.string().trim().max(180).optional(),
})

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
    errorLogger.logServerError(error, { endpoint: 'livelihood', context: 'Error fetching livelihood data:' })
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
    errorLogger.logServerError(error, { endpoint: 'livelihood', context: 'Error in livelihood:' })
    return NextResponse.json(
      { error: 'Failed to process livelihood request' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  const { client: supabase } = await getAuthenticatedServerClient(request);

  try {
    const limited = await rateLimit(request, 'livelihood:patch', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, livelihoodUpdateSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { business_id, microfinance_id, loan_id, mentor_id, relationship_id, status, description, location } = parsed.data

    if (business_id) {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('business_profiles')
        .select('user_id')
        .eq('id', business_id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const updateData: Record<string, string | null> = {}
      if (status) updateData.status = status
      if (description) updateData.description = description
      if (location) updateData.location = location

      const { data, error } = await supabase
        .from('business_profiles')
        .update(updateData)
        .eq('id', business_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ business: data })
    }

    if (microfinance_id) {
      // Verify through business ownership
      const { data: loan, error: loanError } = await supabase
        .from('microfinance_requests')
        .select('business_profiles!inner(user_id)')
        .eq('id', microfinance_id)
        .single()

      const businessProfiles = loan?.business_profiles
      const businessProfile = Array.isArray(businessProfiles) ? businessProfiles[0] : businessProfiles
      const ownerId = businessProfile && typeof businessProfile === 'object' && 'user_id' in businessProfile
        ? businessProfile.user_id
        : undefined
      if (loanError || ownerId !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const updateData: Record<string, string> = {}
      if (status) updateData.status = status

      const { data, error } = await supabase
        .from('microfinance_requests')
        .update(updateData)
        .eq('id', microfinance_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ request: data })
    }

    if (loan_id) {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('equipment_loans')
        .select('user_id')
        .eq('id', loan_id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const updateData: Record<string, string> = {}
      if (status) updateData.status = status

      const { data, error } = await supabase
        .from('equipment_loans')
        .update(updateData)
        .eq('id', loan_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ loan: data })
    }

    if (mentor_id) {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('business_mentors')
        .select('user_id')
        .eq('id', mentor_id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const updateData: Record<string, string> = {}
      if (status) updateData.status = status

      const { data, error } = await supabase
        .from('business_mentors')
        .update(updateData)
        .eq('id', mentor_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ mentor: data })
    }

    if (relationship_id) {
      // Verify ownership (either mentor or mentee)
      const { data: existing, error: fetchError } = await supabase
        .from('mentorship_relationships')
        .select('mentor_id, mentee_id')
        .eq('id', relationship_id)
        .single()

      if (fetchError || (existing?.mentor_id !== auth.user.id && existing?.mentee_id !== auth.user.id)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const updateData: Record<string, string> = {}
      if (status) updateData.status = status

      const { data, error } = await supabase
        .from('mentorship_relationships')
        .update(updateData)
        .eq('id', relationship_id)
        .select()
        .single()

      if (error) throw error
      return NextResponse.json({ relationship: data })
    }

    return NextResponse.json({ error: 'Missing required ID parameter' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'livelihood', context: 'Error updating livelihood:' })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update livelihood' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const { client: supabase } = await getAuthenticatedServerClient(request);

  try {
    const limited = await rateLimit(request, 'livelihood:delete', 10)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') // business, loan, mentor, relationship
    const id = searchParams.get('id')

    if (!type || !id) {
      return NextResponse.json({ error: 'Missing type or id parameter' }, { status: 400 })
    }

    if (type === 'business') {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('business_profiles')
        .select('user_id')
        .eq('id', id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('business_profiles')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    if (type === 'loan') {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('equipment_loans')
        .select('user_id')
        .eq('id', id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('equipment_loans')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    if (type === 'mentor') {
      // Verify ownership
      const { data: existing, error: fetchError } = await supabase
        .from('business_mentors')
        .select('user_id')
        .eq('id', id)
        .single()

      if (fetchError || existing?.user_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('business_mentors')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    if (type === 'relationship') {
      // Verify ownership (mentor can end relationship)
      const { data: existing, error: fetchError } = await supabase
        .from('mentorship_relationships')
        .select('mentor_id')
        .eq('id', id)
        .single()

      if (fetchError || existing?.mentor_id !== auth.user.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
      }

      const { error } = await supabase
        .from('mentorship_relationships')
        .delete()
        .eq('id', id)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'livelihood', context: 'Error deleting livelihood:' })
    return NextResponse.json({ error: 'Failed to delete livelihood' }, { status: 500 })
  }
}
