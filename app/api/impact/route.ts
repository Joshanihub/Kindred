import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { parseJson, rateLimit, requireRole, requireUser } from '@/lib/api-security'
import { z } from 'zod'

const impactActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('record_metric'),
    campaign_id: z.string().uuid(),
    metric_type: z.string().trim().min(2).max(120),
    metric_value: z.coerce.number(),
    supporting_evidence: z.string().trim().max(3000).optional().nullable(),
  }),
  z.object({
    action: z.literal('submit_story'),
    campaign_id: z.string().uuid(),
    beneficiary_name: z.string().trim().max(120).optional().nullable(),
    story_text: z.string().trim().min(10).max(5000),
    impact_type: z.string().trim().min(2).max(120),
    before_photo_url: z.string().url().optional().nullable(),
    after_photo_url: z.string().url().optional().nullable(),
    consent_to_share: z.boolean(),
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
    const endpoint = searchParams.get('endpoint') // donor_impact, campaign_metrics, stories
    const donor_id = searchParams.get('donor_id')
    const campaign_id = searchParams.get('campaign_id')

    if (endpoint === 'donor_impact') {
      const { data, error } = await supabase
        .from('donor_impact_metrics')
        .select('*')
        .eq('donor_id', donor_id)

      if (error) throw error
      return NextResponse.json({ impact: data?.[0] || null })
    }

    if (endpoint === 'campaign_metrics') {
      const { data, error } = await supabase
        .from('campaign_outcome_metrics')
        .select('*')
        .eq('campaign_id', campaign_id)

      if (error) throw error
      return NextResponse.json({ metrics: data || [] })
    }

    if (endpoint === 'stories') {
      const { data, error } = await supabase
        .from('beneficiary_impact_stories')
        .select('*')
        .eq('approved', true)
        .limit(10)

      if (error) throw error
      return NextResponse.json({ stories: data || [] })
    }

    return NextResponse.json({ error: 'Invalid endpoint' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'impact', context: 'Error fetching impact data:' })
    return NextResponse.json(
      { error: 'Failed to fetch impact data' },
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
    const limited = await rateLimit(request, 'impact:post', 30)
    if (limited) return limited

    const parsed = await parseJson(request, impactActionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    if (parsed.data.action === 'record_metric') {
      const auth = await requireRole(request, supabase, ['admin', 'moderator'])
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('campaign_outcome_metrics')
        .insert([{
          campaign_id: parsed.data.campaign_id,
          metric_type: parsed.data.metric_type,
          metric_value: parsed.data.metric_value,
          measurement_date: new Date(),
          verified_by: auth.user.id,
          supporting_evidence: parsed.data.supporting_evidence
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ metric: data?.[0] }, { status: 201 })
    }

    if (parsed.data.action === 'submit_story') {
      const auth = await requireUser(request, supabase)
      if (auth.error || !auth.user) return auth.error

      const { data, error } = await supabase
        .from('beneficiary_impact_stories')
        .insert([{
          campaign_id: parsed.data.campaign_id,
          beneficiary_name: parsed.data.beneficiary_name,
          story_text: parsed.data.story_text,
          impact_type: parsed.data.impact_type,
          before_photo_url: parsed.data.before_photo_url,
          after_photo_url: parsed.data.after_photo_url,
          created_by_id: auth.user.id,
          consent_to_share: parsed.data.consent_to_share,
          approved: false
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ story: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'impact', context: 'Error in impact:' })
    return NextResponse.json(
      { error: 'Failed to process impact request' },
      { status: 500 }
    )
  }
}
