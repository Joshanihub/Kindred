import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { errorLogger } from '@/lib/error-logger'
import { z } from 'zod'

export async function GET(request: NextRequest) {
  const { client: supabase } = await getAuthenticatedServerClient(request);
  
  try {
    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', auth.user.id)
      .single()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to fetch profile' },
        { status: 500 }
      )
    }

    return NextResponse.json({ profile: data })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'profile', method: 'GET' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}

const updateProfileSchema = z.object({
  display_name: z.string().trim().min(2).max(100).optional(),
  phone_number: z.string().trim().max(30).optional().nullable(),
  avatar_url: z.string().url().optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  location: z.string().trim().max(180).optional().nullable(),
  skills: z.array(z.string()).optional(),
  languages: z.array(z.string()).optional(),
  emergency_contact_name: z.string().trim().max(100).optional().nullable(),
  emergency_contact_phone: z.string().trim().max(30).optional().nullable(),
});

export async function PATCH(request: NextRequest) {
  const { client: supabase } = await getAuthenticatedServerClient(request);
  
  try {
    const limited = await rateLimit(request, 'profile:patch', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, updateProfileSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const updateData = parsed.data;

    const { data, error } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', auth.user.id)
      .select()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to update profile' },
        { status: 500 }
      )
    }

    return NextResponse.json({ profile: data?.[0] })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'profile', method: 'PATCH' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}
