import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const mentorQuerySchema = z.object({
  expertise: z.string().trim().min(1).max(100).optional(),
  language: z.string().trim().min(1).max(100).optional(),
  location: z.string().trim().min(1).max(100).optional(),
  crisis: z.enum(['true', 'false']).optional(),
});

// GET: Fetch mentors with filters
export async function GET(req: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(req);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: req.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'GET',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const { searchParams } = new URL(req.url)
    const parsedQuery = mentorQuerySchema.safeParse(Object.fromEntries(searchParams.entries()))
    if (!parsedQuery.success) {
      return NextResponse.json({ error: 'Invalid query parameters' }, { status: 400 })
    }

    const { expertise, language, location, crisis } = parsedQuery.data
    const inCrisisMode = crisis === 'true'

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

    if (location) {
      query = query.ilike('city', `%${location}%`)
    }

    if (inCrisisMode) {
      query = query.eq('in_crisis_mode', true)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ mentors: data }, { status: 200 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'mentor', context: 'Error fetching mentors:' })
    return NextResponse.json(
      { error: 'Failed to fetch mentors' },
      { status: 500 }
    )
  }
}

const createMentorSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  expertise: z.array(z.string()).min(1),
  languages: z.array(z.string()).min(1),
  city: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100),
});

// POST: Create mentor profile
export async function POST(req: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(req);
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    route: req.nextUrl.pathname,
    clientType: 'authenticated',
    userId: authContext?.data?.user?.id,
    action: 'POST',
    status: 'attempt',
    rlsEnforced: true,
  }));

  try {
    const limited = await rateLimit(req, 'mentor:post', 20)
    if (limited) return limited

    const auth = await requireUser(req, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(req, createMentorSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { fullName, expertise, languages, city, country } = parsed.data

    const { data, error } = await supabase
      .from('mentors')
      .insert({
        user_id: auth.user.id,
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
    errorLogger.logServerError(error, { endpoint: 'mentor', context: 'Error creating mentor:' })
    return NextResponse.json(
      { error: 'Failed to create mentor profile' },
      { status: 500 }
    )
  }
}
