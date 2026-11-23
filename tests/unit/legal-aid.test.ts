import { beforeEach, describe, expect, it, vi } from 'vitest'

const { withUserContext, query } = vi.hoisted(() => ({
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/neon', () => ({ withUserContext }))

import {
  createLegalProfessionalDraft,
  createLegalResourceDraft,
  listLegalProfessionals,
  listLegalResources,
  publishLegalResource,
  verifyLegalProfessional,
} from '@/lib/db/legal-aid'

const moderatorId = '550e8400-e29b-41d4-a716-446655440000'
const professionalId = 'a7ee09d3-a646-4a63-b446-c8d61797323a'
const resourceId = 'd83a8754-026c-4fde-814c-e1e2d9268345'

describe('Legal Aid repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
  })

  it('lists only verified public professionals and selects no verification evidence', async () => {
    query.mockResolvedValue({ rows: [{ id: professionalId, public_name: 'Counsel' }] })

    const result = await listLegalProfessionals({
      specialization: 'Refugee law', country: 'Kenya', language: 'sw', search: 'counsel', limit: 10,
    })

    expect(result).toEqual([{ id: professionalId, public_name: 'Counsel' }])
    expect(withUserContext).toHaveBeenCalledWith(null, expect.any(Function))
    expect(query.mock.calls[0][0]).toContain('WHERE verified = true')
    expect(query.mock.calls[0][0]).not.toMatch(/license|verified_by|created_by/i)
    expect(query.mock.calls[0][0]).toContain('public_name ILIKE')
    expect(query.mock.calls[0][1]).toEqual(['Refugee law', 'Kenya', 'sw', 'counsel', 10])
  })

  it('lists only published public resources', async () => {
    query.mockResolvedValue({ rows: [{ id: resourceId, title: 'Asylum guide' }] })

    await listLegalResources({
      resourceType: 'guide', country: 'Kenya', language: 'en', caseType: 'asylum', search: 'asylum', limit: 20,
    })

    expect(withUserContext).toHaveBeenCalledWith(null, expect.any(Function))
    expect(query.mock.calls[0][0]).toContain('WHERE published = true')
    expect(query.mock.calls[0][0]).toContain('left(content, 2000) AS content')
    expect(query.mock.calls[0][0]).toContain("content ILIKE '%' || $5 || '%'")
    expect(query.mock.calls[0][1]).toEqual(['guide', 'Kenya', 'en', 'asylum', 'asylum', 20])
  })

  it('creates professional drafts as unverified with public consent timestamp', async () => {
    query.mockResolvedValue({ rows: [{ id: professionalId, verified: false }] })

    await createLegalProfessionalDraft(moderatorId, {
      publicName: 'Counsel',
      specialization: 'Refugee law',
      countryOfPractice: 'Kenya',
      languagesSpoken: ['en'],
      providesProBono: true,
      publicContactUrl: null,
    })

    expect(withUserContext).toHaveBeenCalledWith(moderatorId, expect.any(Function))
    expect(query.mock.calls[0][0]).toContain('public_consent_at, created_by')
    expect(query.mock.calls[0][1]).toEqual(['Counsel', 'Refugee law', 'Kenya', ['en'], true, null, moderatorId])
    expect(query.mock.calls[0][0]).not.toMatch(/license_number|documents_url/i)
  })

  it('requires a different moderator to verify a professional draft', async () => {
    query.mockResolvedValue({ rows: [{ id: professionalId, verified: true }] })

    await verifyLegalProfessional(moderatorId, professionalId)

    expect(query.mock.calls[0][0]).toContain('created_by IS DISTINCT FROM $2')
    expect(query.mock.calls[0][1]).toEqual([professionalId, moderatorId])
  })

  it('requires a different moderator to publish a legal resource draft', async () => {
    query.mockResolvedValue({ rows: [{ id: resourceId, published: true }] })

    await publishLegalResource(moderatorId, resourceId)

    expect(query.mock.calls[0][0]).toContain('created_by IS DISTINCT FROM $2')
    expect(query.mock.calls[0][1]).toEqual([resourceId, moderatorId])
  })

  it('creates resources as unpublished drafts', async () => {
    query.mockResolvedValue({ rows: [{ id: resourceId, published: false }] })

    await createLegalResourceDraft(moderatorId, {
      resourceType: 'guide',
      title: 'Asylum guide',
      summary: null,
      content: 'Verified guidance from a public source.',
      sourceName: 'Public agency',
      sourceUrl: 'https://example.test/guide',
      relatedCaseTypes: ['asylum'],
      countryRelevant: null,
      languagesAvailable: ['en'],
    })

    expect(query.mock.calls[0][0]).toContain('INSERT INTO public.legal_resources')
    expect(query.mock.calls[0][1]).toContain(moderatorId)
    expect(query.mock.calls[0][0]).not.toContain('published = true')
  })
})