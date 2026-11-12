import 'server-only'

import type { PoolClient } from '@neondatabase/serverless'
import { z } from 'zod'
import { getSql, withUserContext } from '@/lib/neon'

const crisisAlertSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  severity_level: z.enum(['blue', 'yellow', 'red']),
  location_name: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  crisis_type: z.string(),
  status: z.enum(['active', 'resolved', 'archived']),
  created_by: z.string().uuid().nullable(),
  created_at: z.union([z.string(), z.date()]).transform((value) =>
    value instanceof Date ? value.toISOString() : value,
  ),
})

const subscriptionSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  crisis_id: z.string().uuid().nullable(),
  region: z.string().nullable(),
  notification_preference: z.enum(['all', 'urgent_only', 'none']),
  distance_preference: z.number(),
  created_at: z.union([z.string(), z.date()]).transform((value) =>
    value instanceof Date ? value.toISOString() : value,
  ),
})

export type CrisisAlert = z.infer<typeof crisisAlertSchema>
export type CrisisAlertInput = Pick<
  CrisisAlert,
  'title' | 'description' | 'severity_level' | 'location_name' | 'latitude' | 'longitude' | 'crisis_type'
>
export type CrisisSubscriptionInput = {
  crisisId?: string | null
  region?: string | null
  notificationPreference: 'all' | 'urgent_only' | 'none'
  distancePreference: number
}

const alertColumns = `
  id, title, description, severity_level, location_name, latitude, longitude,
  crisis_type, status, created_by, created_at
`

export async function listCrisisAlerts(status: CrisisAlert['status'], severity?: CrisisAlert['severity_level']) {
  const sql = getSql()
  const rows = severity
    ? await sql`
        SELECT id, title, description, severity_level, location_name, latitude, longitude,
               crisis_type, status, created_by, created_at
        FROM public.crisis_alerts
        WHERE status = ${status} AND severity_level = ${severity}
        ORDER BY created_at DESC
        LIMIT 100
      `
    : await sql`
        SELECT id, title, description, severity_level, location_name, latitude, longitude,
               crisis_type, status, created_by, created_at
        FROM public.crisis_alerts
        WHERE status = ${status}
        ORDER BY created_at DESC
        LIMIT 100
      `
  return z.array(crisisAlertSchema).parse(rows)
}

async function insertCrisisAlert(
  client: PoolClient,
  userId: string,
  input: CrisisAlertInput,
) {
  const result = await client.query(
    `INSERT INTO public.crisis_alerts (
       title, description, severity_level, location_name, latitude, longitude, crisis_type, created_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${alertColumns}`,
    [
      input.title,
      input.description,
      input.severity_level,
      input.location_name,
      input.latitude,
      input.longitude,
      input.crisis_type,
      userId,
    ],
  )
  return crisisAlertSchema.parse(result.rows[0])
}

export function createCrisisAlert(userId: string, input: CrisisAlertInput) {
  return withUserContext(userId, (client) => insertCrisisAlert(client, userId, input))
}

export function createCrisisSubscription(userId: string, input: CrisisSubscriptionInput) {
  return withUserContext(userId, async (client) => {
    const result = input.crisisId
      ? await client.query(
          `INSERT INTO public.user_crisis_subscriptions (
             user_id, crisis_id, region, notification_preference, distance_preference
           )
           SELECT $1, id, $3, $4, $5
           FROM public.crisis_alerts
           WHERE id = $2 AND status = 'active'
           ON CONFLICT (user_id, crisis_id) WHERE crisis_id IS NOT NULL
           DO UPDATE SET region = EXCLUDED.region,
                         notification_preference = EXCLUDED.notification_preference,
                         distance_preference = EXCLUDED.distance_preference
           RETURNING id, user_id, crisis_id, region, notification_preference, distance_preference, created_at`,
          [
            userId,
            input.crisisId,
            input.region ?? null,
            input.notificationPreference,
            input.distancePreference,
          ],
        )
      : await client.query(
          `INSERT INTO public.user_crisis_subscriptions (
             user_id, region, notification_preference, distance_preference
           )
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_id, lower(region))
             WHERE crisis_id IS NULL AND region IS NOT NULL
           DO UPDATE SET notification_preference = EXCLUDED.notification_preference,
                         distance_preference = EXCLUDED.distance_preference
           RETURNING id, user_id, crisis_id, region, notification_preference, distance_preference, created_at`,
          [
            userId,
            input.region,
            input.notificationPreference,
            input.distancePreference,
          ],
        )
    const row = result.rows[0]
    return row ? subscriptionSchema.parse(row) : null
  })
}

export function updateCrisisAlert(
  userId: string,
  id: string,
  input: Partial<CrisisAlertInput>,
) {
  return withUserContext(userId, async (client) => {
    const result = await client.query(
      `UPDATE public.crisis_alerts
       SET title = COALESCE($2, title),
           description = COALESCE($3, description),
           severity_level = COALESCE($4, severity_level),
           location_name = COALESCE($5, location_name),
           latitude = CASE WHEN $6::boolean THEN $7 ELSE latitude END,
           longitude = CASE WHEN $8::boolean THEN $9 ELSE longitude END,
           crisis_type = COALESCE($10, crisis_type),
           updated_at = now()
       WHERE id = $1
       RETURNING ${alertColumns}`,
      [
        id,
        input.title ?? null,
        input.description ?? null,
        input.severity_level ?? null,
        input.location_name ?? null,
        Object.hasOwn(input, 'latitude'),
        input.latitude ?? null,
        Object.hasOwn(input, 'longitude'),
        input.longitude ?? null,
        input.crisis_type ?? null,
      ],
    )
    const row = result.rows[0]
    return row ? crisisAlertSchema.parse(row) : null
  })
}

export function deleteCrisisAlert(userId: string, id: string) {
  return withUserContext(userId, async (client) => {
    const result = await client.query(
      'DELETE FROM public.crisis_alerts WHERE id = $1 RETURNING id',
      [id],
    )
    return result.rowCount === 1
  })
}
