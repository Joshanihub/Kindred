import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const translationActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('request_translation'),
    document_type: z.string().trim().min(2).max(120),
    source_language: z.string().trim().min(2).max(20),
    target_language: z.string().trim().min(2).max(20),
    document_url: z.string().url().optional().nullable(),
    document_content: z.string().trim().max(20_000).optional().nullable(),
    is_urgent: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal('register_translator'),
    languages: z.array(z.string().trim().min(2).max(40)).min(1).max(40),
    expertise_areas: z.array(z.string().trim().min(2).max(120)).max(30).optional().default([]),
  }),
  z.object({
    action: z.literal('complete_translation'),
    request_id: z.string().uuid(),
    translated_content: z.string().trim().min(1).max(50_000),
  }),
])

const translationUpdateSchema = z.object({
  request_id: z.string().uuid(),
  is_urgent: z.boolean().optional(),
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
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
    const limited = await rateLimit(request, 'translations:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const endpoint = searchParams.get('endpoint') // requests or translators
    if (endpoint === 'requests') {
      const { data, error } = await supabase
        .from('translation_requests')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ requests: data || [] })
    }

    if (endpoint === 'translators') {
      const { data, error } = await supabase
        .from('volunteer_translators')
        .select('*')
        .or('verified.eq.true,availability_status.eq.available')

      if (error) throw error
      return NextResponse.json({ translators: data || [] })
    }

    if (endpoint === 'mine') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('translation_requests')
        .select('*')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })

      if (error) throw error
      return NextResponse.json({ requests: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'translations', context: 'Error fetching translations:' })
    return NextResponse.json(
      { error: 'Failed to fetch translations' },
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
    const limited = await rateLimit(request, 'translations:post', 30)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, translationActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'request_translation') {
      const { data, error } = await supabase
        .from('translation_requests')
        .insert([{
          user_id: auth.user.id,
          document_type: parsed.data.document_type,
          source_language: parsed.data.source_language,
          target_language: parsed.data.target_language,
          document_url: parsed.data.document_url,
          document_content: parsed.data.document_content,
          is_urgent: parsed.data.is_urgent,
          status: 'pending'
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ request: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'register_translator') {
      const { data, error } = await supabase
        .from('volunteer_translators')
        .insert([{
          user_id: auth.user.id,
          languages: parsed.data.languages,
          expertise_areas: parsed.data.expertise_areas
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ translator: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'complete_translation') {
      const { data, error } = await supabase
        .from('translations_completed')
        .insert([{
          request_id: parsed.data.request_id,
          translator_id: auth.user.id,
          translated_content: parsed.data.translated_content
        }])
        .select()

      if (error) throw error

      await supabase
        .from('translation_requests')
        .update({ status: 'completed', completed_at: new Date() })
        .eq('id', parsed.data.request_id)

      return NextResponse.json({ translation: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'translations', context: 'Error in translations:' })
    return NextResponse.json(
      { error: 'Failed to process translation request' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);

  try {
    const limited = await rateLimit(request, 'translations:patch', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, translationUpdateSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { request_id, is_urgent, status } = parsed.data

    // Verify ownership
    const { data: existing, error: fetchError } = await supabase
      .from('translation_requests')
      .select('user_id')
      .eq('id', request_id)
      .single()

    if (fetchError || existing?.user_id !== auth.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const updateData: Record<string, any> = {}
    if (is_urgent !== undefined) updateData.is_urgent = is_urgent
    if (status) updateData.status = status

    const { data, error } = await supabase
      .from('translation_requests')
      .update(updateData)
      .eq('id', request_id)
      .select()
      .single()

    if (error) throw error
    return NextResponse.json({ request: data })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'translations', context: 'Error updating translation:' })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update translation' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request);

  try {
    const limited = await rateLimit(request, 'translations:delete', 10)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const { searchParams } = new URL(request.url)
    const request_id = searchParams.get('id')

    if (!request_id) {
      return NextResponse.json({ error: 'Missing id parameter' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing, error: fetchError } = await supabase
      .from('translation_requests')
      .select('user_id')
      .eq('id', request_id)
      .single()

    if (fetchError || existing?.user_id !== auth.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    const { error } = await supabase
      .from('translation_requests')
      .delete()
      .eq('id', request_id)

    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'translations', context: 'Error deleting translation:' })
    return NextResponse.json({ error: 'Failed to delete translation' }, { status: 500 })
  }
}
