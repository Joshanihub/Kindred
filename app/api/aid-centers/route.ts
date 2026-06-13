import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole } from '@/lib/api-security'
import { z } from 'zod'

// GET: Fetch aid centers with filters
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
    const centerType = searchParams.get('type')
    const city = searchParams.get('city')
    const country = searchParams.get('country')
    const hasEmergency = searchParams.get('emergency') === 'true'

    let query = supabase
      .from('aid_centers')
      .select('*')
      .eq('is_verified', true)

    if (centerType) {
      query = query.eq('center_type', centerType)
    }

    if (city) {
      query = query.ilike('city', `%${city}%`)
    }

    if (country) {
      query = query.ilike('country', `%${country}%`)
    }

    if (hasEmergency) {
      query = query.eq('has_emergency_resources', true)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ centers: data }, { status: 200 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'aid-centers', context: 'Error fetching aid centers:' })
    return NextResponse.json(
      { error: 'Failed to fetch aid centers' },
      { status: 500 }
    )
  }
}

const createAidCenterSchema = z.object({
  name: z.string().trim().min(3).max(180),
  description: z.string().trim().min(10).max(2000),
  centerType: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100),
  phoneNumber: z.string().trim().max(30).optional().nullable(),
  email: z.string().email().optional().nullable(),
  hoursOfOperation: z.string().trim().max(300).optional().nullable(),
  services: z.array(z.string()).min(1),
  languagesSpoken: z.array(z.string()).min(1),
});

// POST: Create/register aid center (admin only)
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
    const limited = await rateLimit(req, 'aid-centers:post', 20)
    if (limited) return limited

    const auth = await requireRole(req, supabase, ['admin', 'moderator'])
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(req, createAidCenterSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const {
      name,
      description,
      centerType,
      address,
      city,
      country,
      phoneNumber,
      email,
      hoursOfOperation,
      services,
      languagesSpoken
    } = parsed.data

    const { data, error } = await supabase
      .from('aid_centers')
      .insert({
        name,
        description,
        center_type: centerType,
        address,
        city,
        country,
        phone_number: phoneNumber,
        email,
        hours_of_operation: hoursOfOperation,
        services,
        languages_spoken: languagesSpoken,
        is_verified: true, // Auto verify since admin is creating
      })
      .select()

    if (error) throw error

    return NextResponse.json({ center: data[0] }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'aid-centers', context: 'Error creating aid center:' })
    return NextResponse.json(
      { error: 'Failed to create aid center' },
      { status: 500 }
    )
  }
}
