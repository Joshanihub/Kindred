import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const organizationActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('register_org'),
    org_name: z.string().trim().min(2).max(180),
    org_type: z.string().trim().min(2).max(80),
    mission: z.string().trim().max(3000).optional().nullable(),
    country: z.string().trim().min(2).max(120),
    city: z.string().trim().max(120).optional().nullable(),
    latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
    longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
    phone: z.string().trim().max(60).optional().nullable(),
    email: z.string().email().optional().nullable(),
    website: z.string().url().optional().nullable(),
  }),
  z.object({
    action: z.literal('review_org'),
    org_id: z.string().uuid(),
    rating: z.coerce.number().int().min(1).max(5),
    review_text: z.string().trim().max(2000).optional().nullable(),
    service_received: z.string().trim().max(160).optional().nullable(),
  }),
])

const organizationResultSchema = z.object({
  services: z.array(z.object({
    service_category: z.string().nullable().optional(),
  }).passthrough()).nullable().optional(),
}).passthrough()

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
    const country = searchParams.get('country')
    const service = searchParams.get('service')

    let query = supabase
      .from('organizations')
      .select('*, services:org_services(*), reviews:org_reviews(rating)')

    if (country) {
      query = query.eq('country', country)
    }

    const { data, error } = await query.order('rating', { ascending: false })

    if (error) throw error

    // Filter by service if specified
    let results = z.array(organizationResultSchema).parse(data || [])
    if (service) {
      results = results.filter((org) =>
        org.services?.some((item) => item.service_category === service)
      )
    }

    return NextResponse.json({ organizations: results })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'organizations', context: 'Error fetching organizations:' })
    return NextResponse.json(
      { error: 'Failed to fetch organizations' },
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
    const limited = await rateLimit(request, 'organizations:post', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, organizationActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'register_org') {
      const { data, error } = await supabase
        .from('organizations')
        .insert([{
          org_name: parsed.data.org_name,
          org_type: parsed.data.org_type,
          mission: parsed.data.mission,
          country: parsed.data.country,
          city: parsed.data.city,
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          phone: parsed.data.phone,
          email: parsed.data.email,
          website: parsed.data.website,
          verified: false
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ organization: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'review_org') {
      const { data, error } = await supabase
        .from('org_reviews')
        .insert([{
          org_id: parsed.data.org_id,
          reviewer_id: auth.user.id,
          rating: parsed.data.rating,
          review_text: parsed.data.review_text,
          service_received: parsed.data.service_received
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ review: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'organizations', context: 'Error in organizations:' })
    return NextResponse.json(
      { error: 'Failed to process organization request' },
      { status: 500 }
    )
  }
}
