import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import type { ApplicationUser } from '@/lib/db/users'
import { decryptJsonPayload, encryptJsonPayload } from '@/lib/server-encryption'
import { errorLogger } from '@/lib/error-logger'
import { withUserContext } from '@/lib/neon'
import { parseJson, rateLimit } from '@/lib/api-security'

const translationDocumentSchema = z.object({
  document_url: z.string().url().nullable(),
  document_content: z.string().max(20_000).nullable(),
}).strict()

const translationActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('request_translation'),
    document_type: z.string().trim().min(2).max(120),
    source_language: z.string().trim().min(2).max(20),
    target_language: z.string().trim().min(2).max(20),
    document_url: z.string().url().optional().nullable(),
    document_content: z.string().trim().max(20_000).optional().nullable(),
    is_urgent: z.boolean().optional().default(false),
  }).strict(),
  z.object({
    action: z.literal('register_translator'),
    languages: z.array(z.string().trim().min(2).max(40)).min(1).max(40),
    expertise_areas: z.array(z.string().trim().min(2).max(120)).max(30).optional().default([]),
  }).strict(),
  z.object({
    action: z.literal('claim_translation'),
    request_id: z.string().uuid(),
  }).strict(),
  z.object({
    action: z.literal('complete_translation'),
    request_id: z.string().uuid(),
    translated_content: z.string().trim().min(1).max(50_000),
  }).strict(),
])

const translationUpdateSchema = z.object({
  request_id: z.string().uuid(),
  is_urgent: z.boolean().optional(),
  status: z.literal('cancelled').optional(),
}).strict().superRefine((update, context) => {
  if (update.is_urgent === undefined && update.status === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Provide an update.' })
  }
})

const translationQuerySchema = z.object({
  endpoint: z.enum(['requests', 'translators', 'mine', 'document', 'result']),
  id: z.string().uuid().optional(),
}).strict().superRefine((query, context) => {
  if ((query.endpoint === 'document' || query.endpoint === 'result') && !query.id) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['id'],
      message: 'A valid request id is required.',
    })
  }
})

type TranslationRequestRow = {
  id: string
  document_type: string
  source_language: string
  target_language: string
  is_urgent: boolean
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
  created_at: string
  assigned_to_me?: boolean
}

type TranslationDocumentRow = {
  document_payload: string
  encryption_key_id: string
}

type TranslationResultRow = {
  translated_payload: string
  encryption_key_id: string
}

type ActorResult =
  | { user: ApplicationUser; response: null }
  | { user: null; response: NextResponse }

function errorResponse(message: string, status: number, code: string) {
  return NextResponse.json(
    { error: message, code, statusCode: status, requestId: crypto.randomUUID() },
    { status },
  )
}

async function getActor(): Promise<ActorResult> {
  const user = await getCurrentApplicationUser()
  return user
    ? { user, response: null }
    : { user: null, response: errorResponse('Unauthorized', 401, 'UNAUTHORIZED') }
}

function isPrivileged(user: ApplicationUser): boolean {
  return user.role === 'admin' || user.role === 'moderator'
}

function logError(error: unknown, request: NextRequest, method: string) {
  errorLogger.logServerError(error, {
    endpoint: request.nextUrl.pathname,
    method,
    requestId: request.headers.get('x-request-id') ?? undefined,
  })
}

function safeFailure(error: unknown, request: NextRequest, method: string) {
  logError(error, request, method)
  return errorResponse('Translation service is unavailable.', 503, 'TRANSLATION_SERVICE_UNAVAILABLE')
}

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'translations:get', 30)
    if (limited) return limited

    const actor = await getActor()
    if (actor.response || !actor.user) return actor.response

    const query = translationQuerySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    )
    if (!query.success) return errorResponse('Invalid query parameters.', 400, 'INVALID_QUERY')

    const { endpoint, id } = query.data
    if (endpoint === 'requests') {
      const requests = await withUserContext(actor.user.id, async (client) => {
        const eligibility = await client.query<{ eligible: boolean }>(
          `SELECT ($2::boolean OR EXISTS (
             SELECT 1 FROM public.volunteer_translators
             WHERE user_id = $1 AND verified = true
               AND availability_status = 'available'
           )) AS eligible`,
          [actor.user.id, isPrivileged(actor.user)],
        )
        if (!eligibility.rows[0]?.eligible) return null

        const result = await client.query<TranslationRequestRow>(
          `SELECT id, document_type, source_language, target_language, is_urgent,
                  status, created_at::text AS created_at,
                  (assigned_translator_user_id = $1) AS assigned_to_me
           FROM public.translation_requests
           WHERE status = 'pending'
              OR assigned_translator_user_id = $1
              OR ($2::boolean AND status = 'in_progress')
           ORDER BY is_urgent DESC, created_at ASC
           LIMIT 100`,
          [actor.user.id, isPrivileged(actor.user)],
        )
        return result.rows
      })
      if (!requests) return errorResponse('Verified translators only.', 403, 'TRANSLATOR_REQUIRED')
      return NextResponse.json({ requests })
    }

    if (endpoint === 'translators') {
      const result = await withUserContext(actor.user.id, (client) =>
        client.query(
          `SELECT id, languages, expertise_areas, completed_translations,
                  rating, availability_status
           FROM public.volunteer_translators
           WHERE verified = true AND availability_status = 'available'
           ORDER BY rating DESC NULLS LAST, completed_translations DESC
           LIMIT 100`,
        ),
      )
      return NextResponse.json({ translators: result.rows })
    }

    if (endpoint === 'mine') {
      const result = await withUserContext(actor.user.id, (client) =>
        client.query<TranslationRequestRow>(
          `SELECT id, document_type, source_language, target_language, is_urgent,
                  status, created_at::text AS created_at
           FROM public.translation_requests
           WHERE user_id = $1
           ORDER BY created_at DESC
           LIMIT 100`,
          [actor.user.id],
        ),
      )
      return NextResponse.json({ requests: result.rows })
    }

    if (endpoint === 'document' && id) {
      const result = await withUserContext(actor.user.id, (client) =>
        client.query<TranslationDocumentRow>(
          `SELECT request_row.document_payload, request_row.encryption_key_id
           FROM public.translation_requests request_row
           WHERE request_row.id = $1
             AND (
               request_row.user_id = $2
               OR ($3::boolean AND (
                 request_row.assigned_translator_user_id = $2
                 AND EXISTS (
                   SELECT 1 FROM public.volunteer_translators translator
                   WHERE translator.user_id = $2 AND translator.verified = true
                 )
               ))
               OR $4::boolean
             )`,
          [id, actor.user.id, actor.user.role === 'user', isPrivileged(actor.user)],
        ),
      )
      const row = result.rows[0]
      if (!row) return errorResponse('Translation request not found.', 404, 'NOT_FOUND')
      const document = translationDocumentSchema.parse(
        decryptJsonPayload(row.document_payload),
      )
      return NextResponse.json({ document })
    }

    if (endpoint === 'result' && id) {
      const result = await withUserContext(actor.user.id, (client) =>
        client.query<TranslationResultRow>(
          `SELECT completed.translated_payload, completed.encryption_key_id
           FROM public.translations_completed completed
           JOIN public.translation_requests request_row ON request_row.id = completed.request_id
           WHERE request_row.id = $1
             AND (
               request_row.user_id = $2
               OR (
                 request_row.assigned_translator_user_id = $2
                 AND EXISTS (
                   SELECT 1 FROM public.volunteer_translators translator
                   WHERE translator.user_id = $2 AND translator.verified = true
                 )
               )
               OR $3::boolean
             )`,
          [id, actor.user.id, isPrivileged(actor.user)],
        ),
      )
      const row = result.rows[0]
      if (!row) return errorResponse('Translation result not found.', 404, 'NOT_FOUND')
      const translatedContent = z.string().min(1).max(50_000).parse(
        decryptJsonPayload(row.translated_payload),
      )
      return NextResponse.json({ translated_content: translatedContent })
    }

    return errorResponse('Invalid query parameters.', 400, 'INVALID_QUERY')
  } catch (error) {
    return safeFailure(error, request, 'GET')
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'translations:post', 20)
    if (limited) return limited

    const actor = await getActor()
    if (actor.response || !actor.user) return actor.response

    const parsed = await parseJson(request, translationActionSchema)
    if (parsed.error || !parsed.data) return parsed.error
    const action = parsed.data

    if (action.action === 'request_translation') {
      const {
        document_type,
        source_language,
        target_language,
        document_url,
        document_content,
        is_urgent,
      } = action
      if (!document_url && !document_content) {
        return errorResponse('Provide a document URL or document content.', 400, 'INVALID_DOCUMENT')
      }
      const document = encryptJsonPayload({
        document_url: document_url ?? null,
        document_content: document_content ?? null,
      })
      const result = await withUserContext(actor.user.id, (client) =>
        client.query<TranslationRequestRow>(
          `INSERT INTO public.translation_requests
             (user_id, document_type, source_language, target_language, document_payload,
              document_payload_hash, encryption_key_id, is_urgent)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id, document_type, source_language, target_language, is_urgent,
                     status, created_at::text AS created_at`,
          [
            actor.user.id,
            document_type,
            source_language,
            target_language,
            document.encryptedPayload,
            document.hash,
            document.keyId,
            is_urgent,
          ],
        ),
      )
      return NextResponse.json({ request: result.rows[0] }, { status: 201 })
    }

    if (action.action === 'register_translator') {
      const { languages, expertise_areas } = action
      const result = await withUserContext(actor.user.id, (client) =>
        client.query(
          `INSERT INTO public.volunteer_translators (user_id, languages, expertise_areas)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id) DO UPDATE
           SET languages = EXCLUDED.languages,
               expertise_areas = EXCLUDED.expertise_areas,
               availability_status = 'available'
           RETURNING id, languages, expertise_areas, verified, availability_status`,
          [actor.user.id, languages, expertise_areas],
        ),
      )
      return NextResponse.json({ translator: result.rows[0] }, { status: 201 })
    }

    if (action.action === 'claim_translation') {
      const { request_id } = action
      const result = await withUserContext(actor.user.id, (client) =>
        client.query<TranslationRequestRow>(
          `UPDATE public.translation_requests request_row
           SET status = 'in_progress', assigned_translator_user_id = $2
           WHERE request_row.id = $1 AND request_row.status = 'pending'
             AND request_row.assigned_translator_user_id IS NULL
             AND EXISTS (
               SELECT 1 FROM public.volunteer_translators translator
               WHERE translator.user_id = $2 AND translator.verified = true
                 AND translator.availability_status = 'available'
             )
           RETURNING id, document_type, source_language, target_language, is_urgent,
                     status, created_at::text AS created_at, true AS assigned_to_me`,
          [request_id, actor.user.id],
        ),
      )
      const row = result.rows[0]
      if (!row) return errorResponse('Request is unavailable or you are not an eligible translator.', 409, 'CLAIM_CONFLICT')
      return NextResponse.json({ request: row })
    }

    const { request_id, translated_content } = action
    const translatedContent = z.string().min(1).max(50_000).parse(translated_content)
    const encryptedTranslation = encryptJsonPayload(translatedContent)
    const translation = await withUserContext(actor.user.id, async (client) => {
      const updated = await client.query<{ id: string }>(
        `UPDATE public.translation_requests request_row
         SET status = 'completed', completed_at = now()
         WHERE request_row.id = $1
           AND request_row.status = 'in_progress'
           AND request_row.assigned_translator_user_id = $2
           AND EXISTS (
             SELECT 1 FROM public.volunteer_translators translator
             WHERE translator.user_id = $2 AND translator.verified = true
           )
         RETURNING request_row.id`,
        [request_id, actor.user.id],
      )
      if (!updated.rows[0]) return null

      const inserted = await client.query<{ id: string; completed_at: string }>(
        `INSERT INTO public.translations_completed
           (request_id, translator_id, translated_payload, translated_payload_hash, encryption_key_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, completed_at::text AS completed_at`,
        [
          request_id,
          actor.user.id,
          encryptedTranslation.encryptedPayload,
          encryptedTranslation.hash,
          encryptedTranslation.keyId,
        ],
      )
      await client.query(
        `UPDATE public.volunteer_translators
         SET completed_translations = completed_translations + 1
         WHERE user_id = $1`,
        [actor.user.id],
      )
      return inserted.rows[0] ?? null
    })
    if (!translation) return errorResponse('Request is unavailable or not assigned to you.', 409, 'COMPLETION_CONFLICT')
    return NextResponse.json({ translation }, { status: 201 })
  } catch (error) {
    return safeFailure(error, request, 'POST')
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'translations:patch', 20)
    if (limited) return limited

    const actor = await getActor()
    if (actor.response || !actor.user) return actor.response

    const parsed = await parseJson(request, translationUpdateSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const result = await withUserContext(actor.user.id, (client) =>
      client.query<TranslationRequestRow>(
        `UPDATE public.translation_requests
         SET is_urgent = COALESCE($3, is_urgent),
             status = CASE WHEN $4::boolean THEN 'cancelled' ELSE status END,
             assigned_translator_user_id = CASE
               WHEN $4::boolean THEN NULL
               ELSE assigned_translator_user_id
             END
         WHERE id = $1 AND user_id = $2 AND status IN ('pending', 'in_progress')
         RETURNING id, document_type, source_language, target_language, is_urgent,
                   status, created_at::text AS created_at`,
        [
          parsed.data.request_id,
          actor.user.id,
          parsed.data.is_urgent ?? null,
          parsed.data.status === 'cancelled',
        ],
      ),
    )
    const row = result.rows[0]
    if (!row) return errorResponse('Translation request not found.', 404, 'NOT_FOUND')
    return NextResponse.json({ request: row })
  } catch (error) {
    return safeFailure(error, request, 'PATCH')
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'translations:delete', 10)
    if (limited) return limited

    const actor = await getActor()
    if (actor.response || !actor.user) return actor.response

    const query = z.object({ id: z.string().uuid() }).strict().safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    )
    if (!query.success) return errorResponse('A valid request id is required.', 400, 'INVALID_QUERY')

    const result = await withUserContext(actor.user.id, (client) =>
      client.query(
        'DELETE FROM public.translation_requests WHERE id = $1 AND user_id = $2',
        [query.data.id, actor.user.id],
      ),
    )
    if (result.rowCount !== 1) return errorResponse('Translation request not found.', 404, 'NOT_FOUND')
    return NextResponse.json({ success: true })
  } catch (error) {
    return safeFailure(error, request, 'DELETE')
  }
}
