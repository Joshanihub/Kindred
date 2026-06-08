import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { errorLogger } from '@/lib/error-logger'
import { z } from 'zod'

const newsActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('post_article'),
    source_id: z.string().uuid().optional().nullable(),
    title: z.string().trim().min(3).max(240),
    content: z.string().trim().min(10).max(20_000),
    language_code: z.string().trim().min(2).max(12).default('en'),
    crisis_id: z.string().uuid().optional().nullable(),
    article_url: z.string().url().optional().nullable(),
    published_date: z.string().datetime().optional().nullable(),
  }),
  z.object({
    action: z.literal('flag_misinformation'),
    article_id: z.string().uuid(),
    flagged_reason: z.string().trim().min(5).max(1000),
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
    const limited = await rateLimit(request, 'news:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const crisis_id = searchParams.get('crisis_id')
    const language = searchParams.get('language') || 'en'

    let query = supabase
      .from('news_articles')
      .select('*')
      .eq('language_code', language)

    if (crisis_id) {
      query = query.eq('crisis_id', crisis_id)
    }

    const { data, error } = await query.order('published_date', { ascending: false })

    if (error) throw error

    return NextResponse.json({ articles: data || [] })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'news', method: 'GET' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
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
    const limited = await rateLimit(request, 'news:post', 20)
    if (limited) return limited

    const parsed = await parseJson(request, newsActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'post_article') {
      const auth = await requireRole(request, supabase, ['admin', 'moderator'])
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('news_articles')
        .insert([{
          source_id: parsed.data.source_id,
          title: parsed.data.title,
          content: parsed.data.content,
          language_code: parsed.data.language_code,
          crisis_id: parsed.data.crisis_id,
          article_url: parsed.data.article_url,
          published_date: parsed.data.published_date || new Date()
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ article: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'flag_misinformation') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('news_articles')
        .update({
          misinformation_flag: true,
          flagged_reason: parsed.data.flagged_reason
        })
        .eq('id', parsed.data.article_id)
        .select()

      if (error) throw error
      return NextResponse.json({ article: data?.[0] })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'news', method: 'POST' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}
