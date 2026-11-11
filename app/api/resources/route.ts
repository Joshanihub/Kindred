import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAuthenticatedServerClient } from '@/lib/supabase'
import { rateLimit, parseJson } from '@/lib/api-security'
import { z } from 'zod'

const resourceSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1).max(255).trim(),
  description: z.string().min(1).max(5000).trim(),
  category: z.enum(['legal_aid', 'shelter', 'food', 'medical', 'mental_health', 'education', 'livelihood']),
  url: z.string().url(),
  region: z.string().max(100).trim().optional(),
  contact_info: z.string().max(500).trim().optional(),
  availability: z.enum(['always', 'seasonal', 'emergency_only']).optional(),
  target_groups: z.array(z.string()).optional(),
})

export async function GET(request: NextRequest) {
  const { client: supabase } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'resources:get', 30)
    if (limited) return limited

    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')
    const region = searchParams.get('region')

    let query = supabase
      .from('legal_resources')
      .select('*')
      .order('title', { ascending: true })

    if (category) {
      query = query.eq('category', category)
    }

    if (region) {
      query = query.eq('region', region)
    }

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json(data || [])
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'resources', context: 'resources:get error:' })
    return NextResponse.json(
      { error: 'Failed to fetch resources' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'resources:post', 20)
    if (limited) return limited

    if (!authContext?.data?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', authContext.data.user.id)
      .single()

    if (!profile || !['admin', 'moderator'].includes(profile.role)) {
      return NextResponse.json(
        { error: 'Insufficient permissions' },
        { status: 403 }
      )
    }

    const payload = await parseJson(request, resourceSchema)
    if (payload.error) return payload.error

    const insertData = { ...payload.data }
    delete insertData.id
    const { data, error } = await supabase
      .from('legal_resources')
      .insert(insertData)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'resources', context: 'resources:post error:' })
    return NextResponse.json(
      { error: 'Failed to create resource' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'resources:patch', 20)
    if (limited) return limited

    if (!authContext?.data?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', authContext.data.user.id)
      .single()

    if (!profile || !['admin', 'moderator'].includes(profile.role)) {
      return NextResponse.json(
        { error: 'Insufficient permissions' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const resourceId = searchParams.get('id')

    if (!resourceId) {
      return NextResponse.json(
        { error: 'Resource ID required' },
        { status: 400 }
      )
    }

    const updateSchema = resourceSchema.partial()
    const payload = await parseJson(request, updateSchema)
    if (payload.error) return payload.error

    const { data, error } = await supabase
      .from('legal_resources')
      .update(payload.data)
      .eq('id', resourceId)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(data)
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'resources', context: 'resources:patch error:' })
    return NextResponse.json(
      { error: 'Failed to update resource' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  const { client: supabase, user: authContext } = await getAuthenticatedServerClient(request)

  try {
    const limited = await rateLimit(request, 'resources:delete', 20)
    if (limited) return limited

    if (!authContext?.data?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', authContext.data.user.id)
      .single()

    if (!profile || profile.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only admins can delete resources' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const resourceId = searchParams.get('id')

    if (!resourceId) {
      return NextResponse.json(
        { error: 'Resource ID required' },
        { status: 400 }
      )
    }

    const { error } = await supabase
      .from('legal_resources')
      .delete()
      .eq('id', resourceId)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'resources', context: 'resources:delete error:' })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
