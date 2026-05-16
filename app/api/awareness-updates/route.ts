import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole } from '@/lib/api-security'
<<<<<<< HEAD
=======
import { errorLogger } from '@/lib/error-logger'
>>>>>>> agents/industrial-felidae
import { z } from 'zod'

const createAwarenessSchema = z.object({
  causeId: z.string().uuid(),
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(10).max(10_000),
  summary: z.string().trim().max(500).optional().nullable(),
  sourceName: z.string().trim().max(160).optional().nullable(),
  sourceUrl: z.string().url().optional().nullable(),
  impactMetric: z.string().trim().max(160).optional().nullable(),
})

export async function GET(request: NextRequest) {
  try {
    const causeId = request.nextUrl.searchParams.get('causeId')
    const featured = request.nextUrl.searchParams.get('featured')
    const limit = request.nextUrl.searchParams.get('limit') || '10'

    let query = supabase
      .from('awareness_updates')
      .select('*, cause:causes(*)')
      .eq('verified', true)

    if (causeId) {
      query = query.eq('cause_id', causeId)
    }

    if (featured) {
      query = query.eq('featured', featured === 'true')
    }

    const { data, error } = await query
      .order('published_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(parseInt(limit))

    if (error) {
      return NextResponse.json(
        { error: 'Failed to fetch updates' },
        { status: 500 }
      )
    }

    return NextResponse.json(data || [])
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'awareness-updates', method: 'GET' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'awareness-updates:post', 20)
    if (limited) return limited

    const auth = await requireRole(request, supabase, ['admin', 'moderator'])
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, createAwarenessSchema)
    if (parsed.error || !parsed.data) return parsed.error
    const { causeId, title, content, summary, sourceName, sourceUrl, impactMetric } = parsed.data

    const { data, error } = await supabase
      .from('awareness_updates')
      .insert({
        cause_id: causeId,
        title,
        content,
        summary,
        source_name: sourceName,
        source_url: sourceUrl,
        impact_metric: impactMetric,
        verified: true,
        published_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to create update' },
        { status: 500 }
      )
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'awareness-updates', method: 'POST' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}
