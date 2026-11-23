import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import {
  createLegalProfessionalDraft,
  createLegalResourceDraft,
  listLegalProfessionals,
  listLegalResources,
  publishLegalResource,
  verifyLegalProfessional,
} from '@/lib/db/legal-aid'
import { errorLogger } from '@/lib/error-logger'
import { parseJson, rateLimit } from '@/lib/api-security'

const uuidSchema = z.string().uuid()
const resourceTypeSchema = z.enum(['guide', 'template', 'article', 'law_summary'])
const urlSchema = z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value))

const querySchema = z.object({
  endpoint: z.enum(['professionals', 'resources']).default('professionals'),
  specialization: z.string().trim().min(2).max(120).optional(),
  country: z.string().trim().min(2).max(120).optional(),
  language: z.string().trim().min(2).max(20).optional(),
  resourceType: resourceTypeSchema.optional(),
  caseType: z.string().trim().min(2).max(120).optional(),
  q: z.string().trim().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict()

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_professional_draft'),
    public_name: z.string().trim().min(2).max(120),
    specialization: z.string().trim().min(2).max(120),
    country_of_practice: z.string().trim().min(2).max(120),
    languages_spoken: z.array(z.string().trim().min(2).max(20)).max(20).default([]),
    provides_pro_bono: z.boolean().default(false),
    public_contact_url: urlSchema.optional().nullable(),
    public_consent_confirmed: z.literal(true),
  }).strict(),
  z.object({ action: z.literal('verify_professional'), professional_id: uuidSchema }).strict(),
  z.object({
    action: z.literal('create_resource_draft'),
    resource_type: resourceTypeSchema,
    title: z.string().trim().min(3).max(180),
    summary: z.string().trim().max(500).optional().nullable(),
    content: z.string().trim().min(10).max(30_000),
    source_name: z.string().trim().min(2).max(160),
    source_url: urlSchema,
    related_case_types: z.array(z.string().trim().min(2).max(120)).max(30).default([]),
    country_relevant: z.string().trim().max(120).optional().nullable(),
    languages_available: z.array(z.string().trim().min(2).max(20)).min(1).max(20).default(['en']),
  }).strict(),
  z.object({ action: z.literal('publish_resource'), resource_id: uuidSchema }).strict(),
])

function isModerator(role: string) {
  return role === 'admin' || role === 'moderator'
}

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'legal-aid:get', 60)
    if (limited) return limited

    const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams.entries()))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid legal aid query' }, { status: 400 })

    const filters = parsed.data
    if (filters.endpoint === 'professionals') {
      const professionals = await listLegalProfessionals({
        specialization: filters.specialization,
        country: filters.country,
        language: filters.language,
        search: filters.q,
        limit: filters.limit,
      })
      return NextResponse.json({ professionals })
    }

    const resources = await listLegalResources({
      resourceType: filters.resourceType,
      country: filters.country,
      language: filters.language,
      caseType: filters.caseType,
      search: filters.q,
      limit: filters.limit,
    })
    return NextResponse.json({ resources })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'legal-aid', method: 'GET' })
    return NextResponse.json({ error: 'Unable to load public legal aid information' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'legal-aid:post', 20)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!isModerator(user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const parsed = await parseJson(request, actionSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const action = parsed.data
    if (action.action === 'create_professional_draft') {
      const professional = await createLegalProfessionalDraft(user.id, {
        publicName: action.public_name,
        specialization: action.specialization,
        countryOfPractice: action.country_of_practice,
        languagesSpoken: action.languages_spoken ?? [],
        providesProBono: action.provides_pro_bono ?? false,
        publicContactUrl: action.public_contact_url ?? null,
      })
      return NextResponse.json({ professional }, { status: 201 })
    }

    if (action.action === 'verify_professional') {
      const professional = await verifyLegalProfessional(user.id, action.professional_id)
      if (!professional) return NextResponse.json({ error: 'Unverified professional draft not found' }, { status: 404 })
      return NextResponse.json({ professional })
    }

    if (action.action === 'create_resource_draft') {
      const resource = await createLegalResourceDraft(user.id, {
        resourceType: action.resource_type,
        title: action.title,
        summary: action.summary ?? null,
        content: action.content,
        sourceName: action.source_name,
        sourceUrl: action.source_url,
        relatedCaseTypes: action.related_case_types ?? [],
        countryRelevant: action.country_relevant ?? null,
        languagesAvailable: action.languages_available ?? ['en'],
      })
      return NextResponse.json({ resource }, { status: 201 })
    }

    const resource = await publishLegalResource(user.id, action.resource_id)
    if (!resource) return NextResponse.json({ error: 'Unpublished resource draft not found' }, { status: 404 })
    return NextResponse.json({ resource })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'legal-aid', method: 'POST' })
    return NextResponse.json({ error: 'Unable to update public legal aid information' }, { status: 500 })
  }
}