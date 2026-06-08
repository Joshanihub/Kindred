import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const skillsActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_class'),
    skill_category: z.string().trim().min(2).max(80),
    skill_name: z.string().trim().min(2).max(160),
    description: z.string().trim().max(3000).optional().nullable(),
    language_codes: z.array(z.string().trim().min(2).max(12)).max(20).optional().default(['en']),
    level: z.string().trim().max(40).optional().nullable(),
    max_participants: z.coerce.number().int().positive().max(1000).optional().nullable(),
    schedule_json: z.any().optional().nullable(),
  }),
  z.object({
    action: z.literal('enroll'),
    class_id: z.string().uuid(),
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
    const limited = await rateLimit(request, 'skills:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // classes or enrollments
    const category = searchParams.get('category')

    if (endpoint === 'classes') {
      let query = supabase
        .from('skill_classes')
        .select('*')
        .in('status', ['published', 'active'])

      if (category) {
        query = query.eq('skill_category', category)
      }

      const { data, error } = await query

      if (error) throw error
      return NextResponse.json({ classes: data || [] })
    }

    if (endpoint === 'enrollments') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('skill_enrollments')
        .select('*, class:skill_classes(*)')
        .eq('user_id', auth.user.id)

      if (error) throw error
      return NextResponse.json({ enrollments: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    console.error('Error fetching skills:', error)
    return NextResponse.json(
      { error: 'Failed to fetch skills' },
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
    const limited = await rateLimit(request, 'skills:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, skillsActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'create_class') {
      const { data, error } = await supabase
        .from('skill_classes')
        .insert([{
          instructor_id: auth.user.id,
          skill_category: parsed.data.skill_category,
          skill_name: parsed.data.skill_name,
          description: parsed.data.description,
          language_codes: parsed.data.language_codes,
          level: parsed.data.level,
          max_participants: parsed.data.max_participants,
          schedule_json: parsed.data.schedule_json,
          is_free: true,
          status: 'published'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ class: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'enroll') {
      const { data, error } = await supabase
        .from('skill_enrollments')
        .insert([{
          class_id: parsed.data.class_id,
          user_id: auth.user.id,
          completion_status: 'enrolled'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ enrollment: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in skills:', error)
    return NextResponse.json(
      { error: 'Failed to process skills request' },
      { status: 500 }
    )
  }
}
