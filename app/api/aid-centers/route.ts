import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'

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
    console.error('Error fetching aid centers:', error)
    return NextResponse.json(
      { error: 'Failed to fetch aid centers' },
      { status: 500 }
    )
  }
}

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
    } = await req.json()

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
        is_verified: false,
      })
      .select()

    if (error) throw error

    return NextResponse.json({ center: data[0] }, { status: 201 })
  } catch (error) {
    console.error('Error creating aid center:', error)
    return NextResponse.json(
      { error: 'Failed to create aid center' },
      { status: 500 }
    )
  }
}
