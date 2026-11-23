import 'server-only'

import { z } from 'zod'
import { decryptJsonPayload, encryptJsonPayload } from '@/lib/server-encryption'
import { getSql, withUserContext } from '@/lib/neon'

const missingPersonDataSchema = z.object({
  first_name: z.string(),
  last_name: z.string(),
  age: z.number().int().nullable(),
  gender: z.string().nullable(),
  description: z.string().nullable(),
  last_seen_location: z.string().nullable(),
  photo_url: z.string().nullable(),
  reporter_contact_phone: z.string().nullable().default(null),
  reporter_contact_email: z.string().nullable().default(null),
  relationship: z.string().nullable().default(null),
})
const publicMissingPersonDataSchema = missingPersonDataSchema.pick({
  first_name: true,
  last_name: true,
  age: true,
  gender: true,
  description: true,
  last_seen_location: true,
  photo_url: true,
})

const checkinDetailsSchema = z.object({
  location: z.string().nullable(),
  message: z.string().nullable(),
})

const familyConnectionPayloadSchema = z.object({
  relation: z.string().trim().min(1).max(80),
}).strict()

type MissingPersonRow = {
  id: string
  reported_by_user_id: string
  encrypted_personal_data: string
  personal_data_hash: string
  status: 'missing' | 'found' | 'reunited' | 'closed'
  created_at: string
  updated_at: string
}

type CheckinRow = {
  id: string
  user_id: string
  crisis_id: string | null
  status: 'safe' | 'needs_help' | 'message'
  encrypted_details: string
  details_hash: string
  sent_via: 'web' | 'sms' | 'ussd'
  provider_message_id?: string | null
  created_at: string
}

type FamilyConnectionRow = Omit<FamilyConnection, 'relation'> & {
  relation: string
  encrypted_relation: string | null
  relation_key_id: string | null
}

export type MissingPersonInput = z.input<typeof missingPersonDataSchema>
export type MissingPerson = z.infer<typeof publicMissingPersonDataSchema> & {
  id: string
  status: MissingPersonRow['status']
  created_at: string
  updated_at: string
}
export type SafetyCheckin = {
  id: string
  user_id: string
  crisis_id: string | null
  status: CheckinRow['status']
  location: string | null
  message: string | null
  sent_via: CheckinRow['sent_via']
  created_at: string
}
export type FamilyConnection = {
  id: string
  user_id: string
  family_member_id: string
  relation: string
  status: 'pending' | 'accepted' | 'blocked'
  is_safe: boolean | null
  last_contact: string | null
  created_at: string
}
export type FamilySafetyData = {
  checkins: SafetyCheckin[]
  family: FamilyConnection[]
}

function toPublicMissingPerson(
  row: Pick<MissingPersonRow, 'id' | 'status' | 'created_at' | 'updated_at' | 'encrypted_personal_data'>,
): MissingPerson {
  const publicData = publicMissingPersonDataSchema.parse(
    decryptJsonPayload(row.encrypted_personal_data),
  )

  return {
    id: row.id,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    ...publicData,
  }
}

function mapFamilyConnection(row: FamilyConnectionRow): FamilyConnection {
  const relation = row.encrypted_relation
    ? familyConnectionPayloadSchema.parse(decryptJsonPayload(row.encrypted_relation)).relation
    : familyConnectionPayloadSchema.parse({ relation: row.relation }).relation
  return {
    id: row.id,
    user_id: row.user_id,
    family_member_id: row.family_member_id,
    relation,
    status: row.status,
    is_safe: row.is_safe,
    last_contact: row.last_contact,
    created_at: row.created_at,
  }
}

export async function listMissingPersons(): Promise<MissingPerson[]> {
  return withUserContext(null, async (client) => {
    const result = await client.query<MissingPersonRow>(
      `SELECT id, reported_by_user_id, encrypted_personal_data, personal_data_hash,
              status, created_at::text AS created_at, updated_at::text AS updated_at
       FROM public.missing_persons
       WHERE status = 'missing'
       ORDER BY created_at DESC
       LIMIT 100`,
    )

    return result.rows.map(toPublicMissingPerson)
  })
}

export async function listFamilyData(userId: string): Promise<FamilySafetyData> {
  return withUserContext(userId, async (client) => {
    const [checkins, family] = await Promise.all([
      client.query<CheckinRow>(
        `SELECT id, user_id, crisis_id, status, encrypted_details, details_hash,
                sent_via, created_at::text AS created_at
         FROM public.safety_checkins
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [userId],
      ),
      client.query<FamilyConnectionRow>(
        `SELECT id, user_id, family_member_id, relation, encrypted_relation, relation_key_id,
                status, is_safe, last_contact::text AS last_contact,
                created_at::text AS created_at
         FROM public.family_connections
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId],
      ),
    ])

    return {
      checkins: checkins.rows.map((row) => ({
        id: row.id,
        user_id: row.user_id,
        crisis_id: row.crisis_id,
        status: row.status,
        sent_via: row.sent_via,
        created_at: row.created_at,
        ...checkinDetailsSchema.parse(decryptJsonPayload(row.encrypted_details)),
      })),
      family: family.rows.map(mapFamilyConnection),
    }
  })
}

export async function createMissingPerson(userId: string, input: MissingPersonInput) {
  const data = missingPersonDataSchema.parse(input)
  const encrypted = encryptJsonPayload(data)
  return withUserContext(userId, async (client) => {
    const result = await client.query<MissingPersonRow>(
      `INSERT INTO public.missing_persons
         (reported_by_user_id, encrypted_personal_data, personal_data_hash, status)
       VALUES ($1, $2, $3, 'missing')
       RETURNING id, reported_by_user_id, encrypted_personal_data, personal_data_hash,
                 status, created_at::text AS created_at, updated_at::text AS updated_at`,
      [userId, encrypted.encryptedPayload, encrypted.hash],
    )
    const row = result.rows[0]
    return row
      ? toPublicMissingPerson(row)
      : null
  })
}

export async function createSafetyCheckin(
  userId: string,
  input: {
    status: CheckinRow['status']
    location?: string | null
    message?: string | null
    sentVia: CheckinRow['sent_via']
    crisisId?: string | null
    providerMessageId?: string | null
  },
) {
  const encrypted = encryptJsonPayload(checkinDetailsSchema.parse({
    location: input.location ?? null,
    message: input.message ?? null,
  }))
  return withUserContext(userId, async (client) => {
    const result = await client.query<CheckinRow>(
      `INSERT INTO public.safety_checkins
         (user_id, crisis_id, status, encrypted_details, details_hash, sent_via, provider_message_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (provider_message_id) WHERE provider_message_id IS NOT NULL DO NOTHING
       RETURNING id, user_id, crisis_id, status, encrypted_details, details_hash,
                 sent_via, created_at::text AS created_at`,
      [userId, input.crisisId ?? null, input.status, encrypted.encryptedPayload, encrypted.hash,
        input.sentVia, input.providerMessageId ?? null],
    )
    let row = result.rows[0]
    if (!row && input.providerMessageId) {
      const existing = await client.query<CheckinRow>(
        `SELECT id, user_id, crisis_id, status, encrypted_details, details_hash,
                sent_via, provider_message_id, created_at::text AS created_at
         FROM public.safety_checkins
         WHERE user_id = $1 AND provider_message_id = $2
         LIMIT 1`,
        [userId, input.providerMessageId],
      )
      row = existing.rows[0]
    }
    return row ? {
      id: row.id,
      user_id: row.user_id,
      crisis_id: row.crisis_id,
      status: row.status,
      sent_via: row.sent_via,
      created_at: row.created_at,
      ...checkinDetailsSchema.parse(decryptJsonPayload(row.encrypted_details)),
    } : null
  })
}

export async function createFamilyConnection(userId: string, familyMemberId: string, relation: string) {
  const encrypted = encryptJsonPayload(familyConnectionPayloadSchema.parse({ relation }))
  return withUserContext(userId, async (client) => {
    const result = await client.query<FamilyConnectionRow>(
      `INSERT INTO public.family_connections
         (user_id, family_member_id, relation, encrypted_relation, relation_hash, relation_key_id)
       VALUES ($1, $2, 'encrypted', $3, $4, $5)
       ON CONFLICT (user_id, family_member_id)
       DO UPDATE SET relation = 'encrypted',
                     encrypted_relation = EXCLUDED.encrypted_relation,
                     relation_hash = EXCLUDED.relation_hash,
                     relation_key_id = EXCLUDED.relation_key_id
       RETURNING id, user_id, family_member_id, relation, encrypted_relation, relation_key_id,
                 status, is_safe,
                 last_contact::text AS last_contact, created_at::text AS created_at`,
      [userId, familyMemberId, encrypted.encryptedPayload, encrypted.hash, encrypted.keyId],
    )
    return result.rows[0] ? mapFamilyConnection(result.rows[0]) : null
  })
}

export async function updateFamilyConnection(userId: string, id: string, relation: string) {
  const encrypted = encryptJsonPayload(familyConnectionPayloadSchema.parse({ relation }))
  return withUserContext(userId, async (client) => {
    const result = await client.query<FamilyConnectionRow>(
      `UPDATE public.family_connections
       SET relation = 'encrypted',
           encrypted_relation = $3,
           relation_hash = $4,
           relation_key_id = $5
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, family_member_id, relation, encrypted_relation, relation_key_id,
                 status, is_safe,
                 last_contact::text AS last_contact, created_at::text AS created_at`,
      [id, userId, encrypted.encryptedPayload, encrypted.hash, encrypted.keyId],
    )
    return result.rows[0] ? mapFamilyConnection(result.rows[0]) : null
  })
}

export async function deleteFamilyConnection(userId: string, id: string) {
  return withUserContext(userId, async (client) => {
    const result = await client.query(
      'DELETE FROM public.family_connections WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId],
    )
    return result.rowCount === 1
  })
}

export async function updateMissingPerson(
  userId: string,
  id: string,
  input: { status?: MissingPersonRow['status']; description?: string },
) {
  return withUserContext(userId, async (client) => {
    const existing = await client.query<MissingPersonRow>(
      `SELECT id, reported_by_user_id, encrypted_personal_data, personal_data_hash,
              status, created_at::text AS created_at, updated_at::text AS updated_at
       FROM public.missing_persons
       WHERE id = $1 AND reported_by_user_id = $2
       FOR UPDATE`,
      [id, userId],
    )
    const row = existing.rows[0]
    if (!row) return null

    const currentData = missingPersonDataSchema.parse(decryptJsonPayload(row.encrypted_personal_data))
    const updatedData = missingPersonDataSchema.parse({
      ...currentData,
      ...(input.description === undefined ? {} : { description: input.description }),
    })
    const encrypted = encryptJsonPayload(updatedData)
    const result = await client.query<MissingPersonRow>(
      `UPDATE public.missing_persons
       SET status = COALESCE($3, status), encrypted_personal_data = $4,
           personal_data_hash = $5, updated_at = now()
       WHERE id = $1 AND reported_by_user_id = $2
       RETURNING id, reported_by_user_id, encrypted_personal_data, personal_data_hash,
                 status, created_at::text AS created_at, updated_at::text AS updated_at`,
      [id, userId, input.status ?? null, encrypted.encryptedPayload, encrypted.hash],
    )
    const updated = result.rows[0]
    return updated ? toPublicMissingPerson(updated) : null
  })
}

export async function deleteMissingPerson(userId: string, id: string) {
  return withUserContext(userId, async (client) => {
    const result = await client.query(
      'DELETE FROM public.missing_persons WHERE id = $1 AND reported_by_user_id = $2 RETURNING id',
      [id, userId],
    )
    return result.rowCount === 1
  })
}

export async function findUserIdByPhone(phone: string) {
  const sql = getSql()
  const rows = await sql`
    SELECT id FROM public.users
    WHERE regexp_replace(phone_number, '[^0-9+]', '', 'g') = ${phone}
    LIMIT 2
  `
  return rows.length === 1 ? z.object({ id: z.string().uuid() }).parse(rows[0]).id : null
}