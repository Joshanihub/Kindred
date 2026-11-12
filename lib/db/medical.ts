import 'server-only'

import { z } from 'zod'
import { decryptJsonPayload, encryptJsonPayload } from '@/lib/server-encryption'
import { withUserContext } from '@/lib/neon'

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ]),
)

export const medicalRecordPayloadSchema = z.object({
  blood_type: z.string().trim().max(12).optional().nullable(),
  allergies: z.array(z.string().trim().max(500)).max(100).optional().nullable(),
  chronic_conditions: z.array(z.string().trim().max(500)).max(100).optional().nullable(),
  medications: z.array(z.string().trim().max(500)).max(100).optional().nullable(),
  emergency_contacts: jsonValueSchema.optional().nullable(),
}).strict()

const medicalHistoryPayloadSchema = z.object({
  event_type: z.string().trim().min(2).max(120),
  event_date: z.string().datetime().nullable(),
  description: z.string().trim().max(3000).nullable(),
  provider_name: z.string().trim().max(160).nullable(),
  provider_location: z.string().trim().max(180).nullable(),
  documents: jsonValueSchema.nullable(),
}).strict()

const accessLevelSchema = z.enum(['view_only', 'view_edit', 'full'])

export const medicalActionSchema = z.discriminatedUnion('action', [
  medicalRecordPayloadSchema.extend({ action: z.literal('create_record') }),
  z.object({
    action: z.literal('add_history'),
    record_id: z.string().uuid(),
    event_type: z.string().trim().min(2).max(120),
    event_date: z.string().datetime().optional().nullable(),
    description: z.string().trim().max(3000).optional().nullable(),
    provider_name: z.string().trim().max(160).optional().nullable(),
    provider_location: z.string().trim().max(180).optional().nullable(),
    documents: jsonValueSchema.optional().nullable(),
  }).strict(),
  z.object({
    action: z.literal('grant_access'),
    record_id: z.string().uuid(),
    doctor_id: z.string().uuid(),
    access_level: accessLevelSchema,
    expires_at: z.string().datetime().optional().nullable(),
  }).strict(),
])

export const medicalUpdateSchema = z.object({
  record_id: z.string().uuid().optional(),
  event_id: z.string().uuid().optional(),
  grant_id: z.string().uuid().optional(),
  blood_type: z.string().trim().max(12).optional().nullable(),
  allergies: z.array(z.string().trim().max(500)).max(100).optional().nullable(),
  chronic_conditions: z.array(z.string().trim().max(500)).max(100).optional().nullable(),
  medications: z.array(z.string().trim().max(500)).max(100).optional().nullable(),
  emergency_contacts: jsonValueSchema.optional().nullable(),
  event_type: z.string().trim().min(2).max(120).optional(),
  event_date: z.string().datetime().optional().nullable(),
  description: z.string().trim().max(3000).optional().nullable(),
  provider_name: z.string().trim().max(160).optional().nullable(),
  provider_location: z.string().trim().max(180).optional().nullable(),
  documents: jsonValueSchema.optional().nullable(),
  access_level: accessLevelSchema.optional(),
  expires_at: z.string().datetime().optional().nullable(),
}).strict().superRefine((value, context) => {
  const targets = [value.record_id, value.event_id, value.grant_id].filter(Boolean)
  if (targets.length !== 1) {
    context.addIssue({ code: 'custom', message: 'Specify exactly one medical resource to update.' })
  }
  const values = Object.entries(value).filter(([key, item]) =>
    !['record_id', 'event_id', 'grant_id'].includes(key) && item !== undefined,
  )
  if (values.length === 0) {
    context.addIssue({ code: 'custom', message: 'Provide at least one medical field to update.' })
  }
})

export const medicalQuerySchema = z.object({
  endpoint: z.enum(['records', 'history']),
  record_id: z.string().uuid().optional(),
}).strict().superRefine((value, context) => {
  if (value.endpoint === 'history' && !value.record_id) {
    context.addIssue({ code: 'custom', path: ['record_id'], message: 'record_id is required for history.' })
  }
})

export const medicalDeleteSchema = z.object({
  type: z.enum(['record', 'event', 'grant']),
  id: z.string().uuid(),
}).strict()

type MedicalRecordRow = {
  id: string
  user_id: string
  encrypted_payload: string
  encryption_key_id: string
  last_updated: string
  created_at: string
}

type MedicalHistoryRow = {
  id: string
  record_id: string
  event_type: string
  encrypted_payload: string
  encryption_key_id: string
  created_at: string
}

type MedicalGrantRow = {
  id: string
  record_id: string
  doctor_id: string
  access_level: z.infer<typeof accessLevelSchema>
  expires_at: string | null
  granted_at: string
  access_count: number
  last_accessed: string | null
}

export type MedicalRecordPayload = z.infer<typeof medicalRecordPayloadSchema>
export type MedicalHistoryPayload = z.infer<typeof medicalHistoryPayloadSchema>
export type MedicalRecord = {
  id: string
  record_encrypted: true
  encryption_key_id: string
  last_updated: string
  created_at: string
  decrypted: MedicalRecordPayload
}
export type MedicalHistoryEvent = {
  id: string
  record_id: string
  event_type: string
  event_date: string
  created_at: string
  encryption_key_id: string
  decrypted: MedicalHistoryPayload
}

function mapMedicalRecord(row: MedicalRecordRow): MedicalRecord {
  return {
    id: row.id,
    record_encrypted: true,
    encryption_key_id: row.encryption_key_id,
    last_updated: row.last_updated,
    created_at: row.created_at,
    decrypted: medicalRecordPayloadSchema.parse(
      decryptJsonPayload(row.encrypted_payload),
    ),
  }
}

function mapMedicalHistory(row: MedicalHistoryRow): MedicalHistoryEvent {
  const payload = medicalHistoryPayloadSchema.parse(decryptJsonPayload(row.encrypted_payload))
  return {
    id: row.id,
    record_id: row.record_id,
    event_type: payload.event_type,
    event_date: payload.event_date ?? row.created_at,
    created_at: row.created_at,
    encryption_key_id: row.encryption_key_id,
    decrypted: payload,
  }
}

function mapMedicalGrant(row: MedicalGrantRow) {
  return {
    id: row.id,
    record_id: row.record_id,
    doctor_id: row.doctor_id,
    access_level: row.access_level,
    expires_at: row.expires_at,
    granted_at: row.granted_at,
    access_count: row.access_count,
    last_accessed: row.last_accessed,
  }
}

export async function getMedicalRecord(userId: string, recordId?: string) {
  return withUserContext(userId, async (client) => {
    const result = await client.query<MedicalRecordRow>(
      `SELECT id, user_id, encrypted_payload, encryption_key_id,
              last_updated::text AS last_updated, created_at::text AS created_at
       FROM public.medical_records record_row
       WHERE ($2::uuid IS NULL AND record_row.user_id = $1)
          OR (
            record_row.id = $2
            AND (
              record_row.user_id = $1
              OR public.has_medical_access(record_row.id)
            )
          )
       LIMIT 1`,
      [userId, recordId ?? null],
    )
    const row = result.rows[0]
    if (row && row.user_id !== userId) {
      await client.query('SELECT public.record_medical_access($1)', [row.id])
    }
    return row ? mapMedicalRecord(row) : null
  })
}

export async function getMedicalHistory(userId: string, recordId: string) {
  return withUserContext(userId, async (client) => {
    const access = await client.query<{ access_level: string | null }>(
      `SELECT grant_row.access_level
       FROM public.medical_records record_row
       LEFT JOIN public.medical_access_grants grant_row
         ON grant_row.record_id = record_row.id
        AND grant_row.doctor_id = $2
        AND (grant_row.expires_at IS NULL OR grant_row.expires_at > now())
       WHERE record_row.id = $1
         AND (record_row.user_id = $2 OR grant_row.id IS NOT NULL)
       LIMIT 1`,
      [recordId, userId],
    )
    const permission = access.rows[0]
    if (!permission) return null

    if (permission.access_level !== null) {
      await client.query(
        'SELECT public.record_medical_access($1)',
        [recordId],
      )
    }

    const result = await client.query<MedicalHistoryRow>(
      `SELECT id, record_id, event_type, encrypted_payload, encryption_key_id,
              created_at::text AS created_at
       FROM public.medical_history_events
       WHERE record_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [recordId],
    )
    return result.rows.map(mapMedicalHistory)
  })
}

export async function createMedicalRecord(userId: string, input: MedicalRecordPayload) {
  const encrypted = encryptJsonPayload(medicalRecordPayloadSchema.parse(input))
  return withUserContext(userId, async (client) => {
    const result = await client.query<MedicalRecordRow>(
      `INSERT INTO public.medical_records
         (user_id, encrypted_payload, encrypted_payload_hash, encryption_key_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO NOTHING
       RETURNING id, user_id, encrypted_payload, encryption_key_id,
                 last_updated::text AS last_updated, created_at::text AS created_at`,
      [userId, encrypted.encryptedPayload, encrypted.hash, encrypted.keyId],
    )
    const row = result.rows[0]
    return row ? mapMedicalRecord(row) : null
  })
}

export async function addMedicalHistory(
  userId: string,
  input: {
    record_id: string
    event_type: string
    event_date?: string | null
    description?: string | null
    provider_name?: string | null
    provider_location?: string | null
    documents?: JsonValue | null
  },
) {
  const encrypted = encryptJsonPayload(medicalHistoryPayloadSchema.parse({
    ...input,
    event_date: input.event_date ?? new Date().toISOString(),
    description: input.description ?? null,
    provider_name: input.provider_name ?? null,
    provider_location: input.provider_location ?? null,
    documents: input.documents ?? null,
  }))
  return withUserContext(userId, async (client) => {
    const result = await client.query<MedicalHistoryRow>(
      `INSERT INTO public.medical_history_events
         (record_id, encrypted_payload, encrypted_payload_hash, encryption_key_id)
       SELECT record_row.id, $3, $4, $5
       FROM public.medical_records record_row
       WHERE record_row.id = $1
         AND (
           record_row.user_id = $2
           OR public.has_medical_access(record_row.id, true)
         )
       RETURNING id, record_id, event_type, encrypted_payload, encryption_key_id,
                 created_at::text AS created_at`,
      [input.record_id, userId, encrypted.encryptedPayload, encrypted.hash, encrypted.keyId],
    )
    const row = result.rows[0]
    return row ? mapMedicalHistory(row) : null
  })
}

export async function grantMedicalAccess(
  userId: string,
  input: { record_id: string; doctor_id: string; access_level: z.infer<typeof accessLevelSchema>; expires_at?: string | null },
) {
  if (input.doctor_id === userId) return null
  const result = await withUserContext(userId, async (client) =>
    client.query<MedicalGrantRow>(
      `INSERT INTO public.medical_access_grants (record_id, doctor_id, access_level, expires_at)
       SELECT record_row.id, doctor_row.id, $4, $5
       FROM public.medical_records record_row
       JOIN public.users doctor_row ON doctor_row.id = $3
       WHERE record_row.id = $1 AND record_row.user_id = $2
       ON CONFLICT (record_id, doctor_id) DO UPDATE
       SET access_level = EXCLUDED.access_level,
           expires_at = EXCLUDED.expires_at,
           granted_at = now()
       RETURNING id, record_id, doctor_id, access_level, expires_at::text AS expires_at,
                 granted_at::text AS granted_at, access_count, last_accessed::text AS last_accessed`,
      [input.record_id, userId, input.doctor_id, input.access_level, input.expires_at ?? null],
    ),
  )
  const row = result.rows[0]
  return row ? mapMedicalGrant(row) : null
}

export async function updateMedicalRecord(userId: string, recordId: string, patch: Partial<MedicalRecordPayload>) {
  return withUserContext(userId, async (client) => {
    const selected = await client.query<MedicalRecordRow>(
      `SELECT id, user_id, encrypted_payload, encryption_key_id,
              last_updated::text AS last_updated, created_at::text AS created_at
       FROM public.medical_records
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [recordId, userId],
    )
    const existing = selected.rows[0]
    if (!existing) return null
    const updatedFields = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    )
    const payload = medicalRecordPayloadSchema.parse({
      ...medicalRecordPayloadSchema.parse(decryptJsonPayload(existing.encrypted_payload)),
      ...updatedFields,
    })
    const encrypted = encryptJsonPayload(payload)
    const updated = await client.query<MedicalRecordRow>(
      `UPDATE public.medical_records
       SET encrypted_payload = $3, encrypted_payload_hash = $4, encryption_key_id = $5,
           last_updated = now()
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, encrypted_payload, encryption_key_id,
                 last_updated::text AS last_updated, created_at::text AS created_at`,
      [recordId, userId, encrypted.encryptedPayload, encrypted.hash, encrypted.keyId],
    )
    const row = updated.rows[0]
    return row ? mapMedicalRecord(row) : null
  })
}

export async function updateMedicalHistory(
  userId: string,
  eventId: string,
  patch: Partial<MedicalHistoryPayload>,
) {
  return withUserContext(userId, async (client) => {
    const selected = await client.query<MedicalHistoryRow>(
      `SELECT event_row.id, event_row.record_id, event_row.event_type, event_row.encrypted_payload,
              event_row.encryption_key_id, event_row.created_at::text AS created_at
       FROM public.medical_history_events event_row
       JOIN public.medical_records record_row ON record_row.id = event_row.record_id
       WHERE event_row.id = $1
         AND (
           record_row.user_id = $2
           OR public.has_medical_access(record_row.id, true)
         )
       FOR UPDATE OF event_row`,
      [eventId, userId],
    )
    const existing = selected.rows[0]
    if (!existing) return null
    const updatedFields = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    )
    const payload = medicalHistoryPayloadSchema.parse({
      ...medicalHistoryPayloadSchema.parse(decryptJsonPayload(existing.encrypted_payload)),
      ...updatedFields,
    })
    const encrypted = encryptJsonPayload(payload)
    const updated = await client.query<MedicalHistoryRow>(
      `UPDATE public.medical_history_events
       SET encrypted_payload = $2, encrypted_payload_hash = $3,
           encryption_key_id = $4, event_type = 'encrypted'
       WHERE id = $1
       RETURNING id, record_id, event_type, encrypted_payload, encryption_key_id,
                 created_at::text AS created_at`,
      [eventId, encrypted.encryptedPayload, encrypted.hash, encrypted.keyId],
    )
    const row = updated.rows[0]
    return row ? mapMedicalHistory(row) : null
  })
}

export async function updateMedicalGrant(
  userId: string,
  grantId: string,
  patch: { access_level?: z.infer<typeof accessLevelSchema>; expires_at?: string | null },
) {
  return withUserContext(userId, async (client) => {
    const updated = await client.query<MedicalGrantRow>(
      `UPDATE public.medical_access_grants grant_row
       SET access_level = COALESCE($3, grant_row.access_level),
           expires_at = CASE WHEN $4::boolean THEN $5::timestamptz ELSE grant_row.expires_at END
       FROM public.medical_records record_row
       WHERE grant_row.id = $1 AND record_row.id = grant_row.record_id
         AND record_row.user_id = $2
       RETURNING grant_row.id, grant_row.record_id, grant_row.doctor_id, grant_row.access_level,
                 grant_row.expires_at::text AS expires_at, grant_row.granted_at::text AS granted_at,
                 grant_row.access_count, grant_row.last_accessed::text AS last_accessed`,
      [
        grantId,
        userId,
        patch.access_level ?? null,
        patch.expires_at !== undefined,
        patch.expires_at ?? null,
      ],
    )
    const row = updated.rows[0]
    return row ? mapMedicalGrant(row) : null
  })
}

export async function deleteMedicalResource(userId: string, type: 'record' | 'event' | 'grant', id: string) {
  return withUserContext(userId, async (client) => {
    const result = type === 'record'
      ? await client.query('DELETE FROM public.medical_records WHERE id = $1 AND user_id = $2', [id, userId])
      : type === 'event'
        ? await client.query(
          `DELETE FROM public.medical_history_events event_row
           USING public.medical_records record_row
           WHERE event_row.id = $1 AND record_row.id = event_row.record_id
             AND record_row.user_id = $2`,
          [id, userId],
        )
        : await client.query(
          `DELETE FROM public.medical_access_grants grant_row
           USING public.medical_records record_row
           WHERE grant_row.id = $1 AND record_row.id = grant_row.record_id
             AND record_row.user_id = $2`,
          [id, userId],
        )
    return result.rowCount === 1
  })
}
