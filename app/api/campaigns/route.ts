import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
import { errorLogger } from '@/lib/error-logger'
import { z } from 'zod'

const createCampaignSchema = z.object({
  causeId: z.string().uuid(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(3000).optional().nullable(),
  goalAmount: z.coerce.number().positive().max(100_000_000).optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
})

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'campaigns:get', 30)
    if (limited) return limited

    // Single campaign lookup (used by donate page)
    const id = request.nextUrl.searchParams.get('id')
    if (id) {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*, cause:causes(*)')
        .eq('id', id)
        .single()

      if (error || !data) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
      }
      return NextResponse.json(data)
    }

    const status = request.nextUrl.searchParams.get('status') || 'active'
    const causeId = request.nextUrl.searchParams.get('causeId')
    const featured = request.nextUrl.searchParams.get('featured')

    let query = supabase
      .from('campaigns')
      .select('*, cause:causes(*)')

    if (status !== 'all') {
      query = query.eq('status', status)
    }

    if (causeId) {
      query = query.eq('cause_id', causeId)
    }

    if (featured) {
      query = query.eq('featured', featured === 'true')
    }

    const { data, error } = await query.order('featured', { ascending: false })

    if (error) {
      return NextResponse.json(
        { error: 'Failed to fetch campaigns' },
        { status: 500 }
      )
    }

    return NextResponse.json(data || [])
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'campaigns', method: 'GET' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'campaigns:post', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, createCampaignSchema)
    if (parsed.error || !parsed.data) return parsed.error
    const { causeId, title, description, goalAmount, imageUrl } = parsed.data

    const slug = title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '')

    const { data, error } = await supabase
      .from('campaigns')
      .insert({
        cause_id: causeId,
        title,
        slug: slug + '-' + Date.now(),
        description,
        goal_amount: goalAmount ? Math.round(goalAmount * 100) : null,
        image_url: imageUrl,
        created_by: auth.user.id,
        status: 'active',
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to create campaign' },
        { status: 500 }
      )
    }

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'campaigns', method: 'POST', userId: 'auth.user.id' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}

const updateCampaignSchema = createCampaignSchema.partial().extend({
  id: z.string().uuid()
});

export async function PATCH(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'campaigns:patch', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, updateCampaignSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { id, goalAmount, ...updateData } = parsed.data;

    const dbUpdate: any = { ...updateData };
    if (goalAmount !== undefined) {
      dbUpdate.goal_amount = goalAmount ? Math.round(goalAmount * 100) : null;
    }

    const { data, error } = await supabase
      .from('campaigns')
      .update(dbUpdate)
      .eq('id', id)
      .eq('created_by', auth.user.id) // Security: only creator can update
      .select()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to update campaign' },
        { status: 500 }
      )
    }

    return NextResponse.json(data?.[0] || {})
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'campaigns', method: 'PATCH' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}

const deleteCampaignSchema = z.object({
  id: z.string().uuid()
});

export async function DELETE(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'campaigns:delete', 20)
    if (limited) return limited

    const auth = await requireUser(request, supabase)
    if (auth.error || !auth.user) return auth.error

    const parsed = await parseJson(request, deleteCampaignSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { error } = await supabase
      .from('campaigns')
      .delete()
      .eq('id', parsed.data.id)
      .eq('created_by', auth.user.id) // Security: only creator can delete

    if (error) {
      return NextResponse.json(
        { error: 'Failed to delete campaign' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'campaigns', method: 'DELETE' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}
