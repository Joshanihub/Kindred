import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const legalAidActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('open_case'),
    lawyer_id: z.string().uuid().optional().nullable(),
    case_type: z.string().trim().min(2).max(120),
    country_jurisdiction: z.string().trim().min(2).max(120),
    urgency_level: z.string().trim().max(40).optional().nullable(),
    description: z.string().trim().min(10).max(5000),
    documents_url: z.string().url().optional().nullable(),
  }),
  z.object({
    action: z.literal('register_lawyer'),
    license_number: z.string().trim().min(2).max(120),
    specialization: z.string().trim().min(2).max(120),
    languages_spoken: z.array(z.string().trim().min(2).max(60)).max(30).optional().default([]),
    provides_pro_bono: z.boolean().optional().default(false),
    hourly_rate: z.coerce.number().nonnegative().optional().nullable(),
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
    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // lawyers, resources, cases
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
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('legal_cases')
        .select('*')
        .eq('client_id', auth.user.id)

      if (error) throw error
      return NextResponse.json({ cases: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'legal-aid', context: 'Error fetching legal data:' })
    return NextResponse.json(
      { error: 'Failed to fetch legal data' },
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
    const limited = await rateLimit(request, 'legal-aid:post', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, legalAidActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'open_case') {
      const { data, error } = await supabase
        .from('legal_cases')
        .insert([{
          client_id: auth.user.id,
          lawyer_id: parsed.data.lawyer_id,
          case_type: parsed.data.case_type,
          country_jurisdiction: parsed.data.country_jurisdiction,
          urgency_level: parsed.data.urgency_level,
          description: parsed.data.description,
          documents_url: parsed.data.documents_url,
          case_status: 'open'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ case: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'register_lawyer') {
      const { data, error } = await supabase
        .from('legal_professionals')
        .insert([{
          user_id: auth.user.id,
          license_number: parsed.data.license_number,
          specialization: parsed.data.specialization,
          languages_spoken: parsed.data.languages_spoken,
          provides_pro_bono: parsed.data.provides_pro_bono,
          hourly_rate: parsed.data.hourly_rate
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ lawyer: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'legal-aid', context: 'Error in legal aid:' })
    return NextResponse.json(
      { error: 'Failed to process legal aid request' },
      { status: 500 }
    )
  }
}
