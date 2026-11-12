import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { parseJson, rateLimit } from '@/lib/api-security'
import { fetchGdacsCrises, fetchReliefWebCrises } from '@/lib/crisis-data-providers'
import {
  createCrisisAlert,
  createCrisisSubscription,
  deleteCrisisAlert,
  listCrisisAlerts,
  updateCrisisAlert,
} from '@/lib/db/crisis-alerts'
import { errorLogger } from '@/lib/error-logger'

const createCrisisAlertSchema = z.object({
  action: z.literal('create_alert').optional(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5000),
  severity_level: z.enum(['blue', 'yellow', 'red']),
  location_name: z.string().trim().min(2).max(180),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  crisis_type: z.string().trim().min(2).max(80),
})

const subscribeSchema = z.object({
  action: z.literal('subscribe'),
  crisis_id: z.string().uuid().optional().nullable(),
  region: z.string().trim().min(2).max(180).optional().nullable(),
  notification_preference: z.enum(['all', 'urgent_only', 'none']).default('all'),
  distance_preference: z.coerce.number().int().min(1).max(1000).default(100),
}).refine((value) => value.crisis_id || value.region, {
  message: 'A crisis_id or region is required',
})

const crisisPostSchema = z.union([subscribeSchema, createCrisisAlertSchema])
const updateCrisisAlertSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  severity_level: z.enum(['blue', 'yellow', 'red']).optional(),
  location_name: z.string().trim().min(2).max(180).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  crisis_type: z.string().trim().min(2).max(80).optional(),
}).refine((value) => Object.keys(value).length > 1, {
  message: 'At least one field to update is required.',
})
const deleteCrisisAlertSchema = z.object({ id: z.string().uuid() })
const querySchema = z.object({
  status: z.enum(['active', 'resolved', 'archived']).default('active'),
  severity: z.enum(['blue', 'yellow', 'red']).optional(),
  source: z.enum(['database', 'reliefweb', 'gdacs', 'external']).default('database'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

function isModerator(role: string): boolean {
  return role === 'admin' || role === 'moderator'
}

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'crisis-alerts:get', 60)
    if (limited) return limited

    const query = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
    if (!query.success) {
      return NextResponse.json({ error: 'Invalid crisis alert query' }, { status: 400 })
    }

    const { status, severity, source, limit } = query.data
    if (status !== 'active') {
      const user = await getCurrentApplicationUser()
      if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      if (!isModerator(user.role)) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
      }
    }

    if (source === 'reliefweb') {
      return NextResponse.json({ alerts: await fetchReliefWebCrises(limit) })
    }
    if (source === 'gdacs') {
      return NextResponse.json({ alerts: await fetchGdacsCrises(limit) })
    }
    if (source === 'external') {
      const [reliefWeb, gdacs] = await Promise.all([
        fetchReliefWebCrises(Math.min(limit, 10)),
        fetchGdacsCrises(Math.min(limit, 10)),
      ])
      return NextResponse.json({ alerts: [...gdacs, ...reliefWeb] })
    }

    return NextResponse.json({ alerts: await listCrisisAlerts(status, severity) })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'crisis-alerts', method: 'GET' })
    return NextResponse.json({ error: 'Failed to fetch crisis alerts' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'crisis-alerts:post', 20)
    if (limited) return limited

    const parsed = await parseJson(request, crisisPostSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    if (parsed.data.action === 'subscribe') {
      const subscription = await createCrisisSubscription(user.id, {
        crisisId: parsed.data.crisis_id,
        region: parsed.data.region,
        notificationPreference: parsed.data.notification_preference ?? 'all',
        distancePreference: parsed.data.distance_preference ?? 100,
      })
      if (!subscription) {
        return NextResponse.json({ error: 'Active crisis alert not found' }, { status: 404 })
      }
      return NextResponse.json({ subscription }, { status: 201 })
    }

    if (!isModerator(user.role)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const alert = await createCrisisAlert(user.id, {
      title: parsed.data.title,
      description: parsed.data.description,
      severity_level: parsed.data.severity_level,
      location_name: parsed.data.location_name,
      latitude: parsed.data.latitude ?? null,
      longitude: parsed.data.longitude ?? null,
      crisis_type: parsed.data.crisis_type,
    })
    return NextResponse.json({ alert }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'crisis-alerts', method: 'POST' })
    return NextResponse.json({ error: 'Failed to create crisis alert' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'crisis-alerts:patch', 20)
    if (limited) return limited

    const parsed = await parseJson(request, updateCrisisAlertSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!isModerator(user.role)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const { id, ...input } = parsed.data
    const alert = await updateCrisisAlert(user.id, id, input)
    if (!alert) return NextResponse.json({ error: 'Crisis alert not found' }, { status: 404 })
    return NextResponse.json({ alert })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'crisis-alerts', method: 'PATCH' })
    return NextResponse.json({ error: 'Failed to update crisis alert' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'crisis-alerts:delete', 20)
    if (limited) return limited

    const parsed = await parseJson(request, deleteCrisisAlertSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!isModerator(user.role)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
    }

    const deleted = await deleteCrisisAlert(user.id, parsed.data.id)
    if (!deleted) return NextResponse.json({ error: 'Crisis alert not found' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'crisis-alerts', method: 'DELETE' })
    return NextResponse.json({ error: 'Failed to delete crisis alert' }, { status: 500 })
  }
}
