import 'server-only'

import { withUserContext } from '@/lib/neon'

export type LegalProfessional = {
  id: string
  public_name: string
  specialization: string
  country_of_practice: string
  languages_spoken: string[]
  provides_pro_bono: boolean
  public_contact_url: string | null
}

export type LegalResource = {
  id: string
  resource_type: 'guide' | 'template' | 'article' | 'law_summary'
  title: string
  summary: string | null
  content: string
  source_name: string
  source_url: string
  related_case_types: string[]
  country_relevant: string | null
  languages_available: string[]
  published_at: string
}

export type LegalDirectoryFilters = {
  specialization?: string
  country?: string
  language?: string
  search?: string
  limit: number
}

export type LegalResourceFilters = {
  resourceType?: LegalResource['resource_type']
  country?: string
  language?: string
  caseType?: string
  search?: string
  limit: number
}

export async function listLegalProfessionals(
  filters: LegalDirectoryFilters,
): Promise<LegalProfessional[]> {
  return withUserContext(null, async (client) => {
    const result = await client.query<LegalProfessional>(
      `SELECT id, public_name, specialization, country_of_practice,
              languages_spoken, provides_pro_bono, public_contact_url
       FROM public.legal_professionals
       WHERE verified = true
         AND ($1::text IS NULL OR specialization = $1)
         AND ($2::text IS NULL OR country_of_practice = $2)
         AND ($3::text IS NULL OR languages_spoken @> ARRAY[$3]::text[])
         AND ($4::text IS NULL OR public_name ILIKE '%' || $4 || '%'
              OR specialization ILIKE '%' || $4 || '%' OR country_of_practice ILIKE '%' || $4 || '%')
       ORDER BY country_of_practice, specialization, public_name
       LIMIT $5`,
      [filters.specialization ?? null, filters.country ?? null, filters.language ?? null,
        filters.search ?? null, filters.limit],
    )
    return result.rows
  })
}

export async function listLegalResources(
  filters: LegalResourceFilters,
): Promise<LegalResource[]> {
  return withUserContext(null, async (client) => {
    const result = await client.query<LegalResource>(
      `SELECT id, resource_type, title, summary, left(content, 2000) AS content, source_name, source_url,
              related_case_types, country_relevant, languages_available,
              published_at::text AS published_at
       FROM public.legal_resources
       WHERE published = true
         AND ($1::text IS NULL OR resource_type = $1)
         AND ($2::text IS NULL OR country_relevant IS NULL OR country_relevant = $2)
         AND ($3::text IS NULL OR languages_available @> ARRAY[$3]::text[])
         AND ($4::text IS NULL OR related_case_types @> ARRAY[$4]::text[])
         AND ($5::text IS NULL OR title ILIKE '%' || $5 || '%'
              OR summary ILIKE '%' || $5 || '%' OR content ILIKE '%' || $5 || '%'
              OR country_relevant ILIKE '%' || $5 || '%')
       ORDER BY published_at DESC, title
       LIMIT $6`,
      [filters.resourceType ?? null, filters.country ?? null, filters.language ?? null,
        filters.caseType ?? null, filters.search ?? null, filters.limit],
    )
    return result.rows
  })
}

export async function createLegalProfessionalDraft(
  moderatorId: string,
  input: {
    publicName: string
    specialization: string
    countryOfPractice: string
    languagesSpoken: string[]
    providesProBono: boolean
    publicContactUrl: string | null
  },
) {
  return withUserContext(moderatorId, async (client) => {
    const result = await client.query<{ id: string; verified: boolean }>(
      `INSERT INTO public.legal_professionals (
         public_name, specialization, country_of_practice, languages_spoken,
         provides_pro_bono, public_contact_url, public_consent_at, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, now(), $7)
       RETURNING id, verified`,
      [input.publicName, input.specialization, input.countryOfPractice, input.languagesSpoken,
        input.providesProBono, input.publicContactUrl, moderatorId],
    )
    return result.rows[0] ?? null
  })
}

export async function verifyLegalProfessional(moderatorId: string, professionalId: string) {
  return withUserContext(moderatorId, async (client) => {
    const result = await client.query<{ id: string; verified: boolean }>(
      `UPDATE public.legal_professionals
       SET verified = true, verified_by = $2, verified_at = now(), updated_at = now()
       WHERE id = $1 AND verified = false AND created_by IS DISTINCT FROM $2
       RETURNING id, verified`,
      [professionalId, moderatorId],
    )
    return result.rows[0] ?? null
  })
}

export async function createLegalResourceDraft(
  moderatorId: string,
  input: {
    resourceType: LegalResource['resource_type']
    title: string
    summary: string | null
    content: string
    sourceName: string
    sourceUrl: string
    relatedCaseTypes: string[]
    countryRelevant: string | null
    languagesAvailable: string[]
  },
) {
  return withUserContext(moderatorId, async (client) => {
    const result = await client.query<{ id: string; published: boolean }>(
      `INSERT INTO public.legal_resources (
         resource_type, title, summary, content, source_name, source_url,
         related_case_types, country_relevant, languages_available, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, published`,
      [input.resourceType, input.title, input.summary, input.content, input.sourceName,
        input.sourceUrl, input.relatedCaseTypes, input.countryRelevant,
        input.languagesAvailable, moderatorId],
    )
    return result.rows[0] ?? null
  })
}

export async function publishLegalResource(moderatorId: string, resourceId: string) {
  return withUserContext(moderatorId, async (client) => {
    const result = await client.query<{ id: string; published: boolean }>(
      `UPDATE public.legal_resources
       SET published = true, approved_by = $2, published_at = now(), updated_at = now()
       WHERE id = $1 AND published = false AND created_by IS DISTINCT FROM $2
       RETURNING id, published`,
      [resourceId, moderatorId],
    )
    return result.rows[0] ?? null
  })
}