import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  rateLimit: vi.fn(),
  listLegalProfessionals: vi.fn(),
  listLegalResources: vi.fn(),
  createLegalProfessionalDraft: vi.fn(),
  createLegalResourceDraft: vi.fn(),
  publishLegalResource: vi.fn(),
  verifyLegalProfessional: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({ getCurrentApplicationUser: mocks.getCurrentApplicationUser }))
vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit: mocks.rateLimit }
})
vi.mock('@/lib/db/legal-aid', () => ({
  listLegalProfessionals: mocks.listLegalProfessionals,
  listLegalResources: mocks.listLegalResources,
  createLegalProfessionalDraft: mocks.createLegalProfessionalDraft,
  createLegalResourceDraft: mocks.createLegalResourceDraft,
  publishLegalResource: mocks.publishLegalResource,
  verifyLegalProfessional: mocks.verifyLegalProfessional,
}))
vi.mock('@/lib/error-logger', () => ({ errorLogger: { logServerError: mocks.logServerError } }))

import { GET, POST } from '@/app/api/legal-aid/route'

const user = { id: '550e8400-e29b-41d4-a716-446655440000', email: 'user@example.test', role: 'user' }
const moderator = { ...user, role: 'moderator' }
const professionalId = 'a7ee09d3-a646-4a63-b446-c8d61797323a'

function postRequest(body: unknown) {
  return new NextRequest('http://localhost/api/legal-aid', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('Legal Aid API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.rateLimit.mockResolvedValue(null)
    mocks.listLegalProfessionals.mockResolvedValue([])
    mocks.listLegalResources.mockResolvedValue([])
  })

  it('serves verified professionals publicly with validated filters', async () => {
    mocks.listLegalProfessionals.mockResolvedValue([{ id: professionalId, public_name: 'Counsel' }])

    const response = await GET(new NextRequest(
      'http://localhost/api/legal-aid?endpoint=professionals&country=Kenya&language=sw&q=refugee&limit=5',
    ))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      professionals: [{ id: professionalId, public_name: 'Counsel' }],
    })
    expect(mocks.listLegalProfessionals).toHaveBeenCalledWith({
      specialization: undefined,
      country: 'Kenya',
      language: 'sw',
      search: 'refugee',
      limit: 5,
    })
  })

  it('serves published resources publicly', async () => {
    mocks.listLegalResources.mockResolvedValue([{ id: 'resource-1', title: 'Asylum guide' }])

    const response = await GET(new NextRequest(
      'http://localhost/api/legal-aid?endpoint=resources&resourceType=guide&caseType=asylum&q=asylum',
    ))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ resources: [{ id: 'resource-1', title: 'Asylum guide' }] })
    expect(mocks.listLegalResources).toHaveBeenCalledWith({
      resourceType: 'guide',
      country: undefined,
      language: undefined,
      caseType: 'asylum',
      search: 'asylum',
      limit: 50,
    })
  })

  it('requires moderator authorization before creating public profiles', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(user)

    const response = await POST(postRequest({
      action: 'create_professional_draft',
      public_name: 'Counsel',
      specialization: 'Refugee law',
      country_of_practice: 'Kenya',
      public_consent_confirmed: true,
    }))

    expect(response.status).toBe(403)
    expect(mocks.createLegalProfessionalDraft).not.toHaveBeenCalled()
  })

  it('requires explicit public-profile consent before creating a professional draft', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(moderator)

    const response = await POST(postRequest({
      action: 'create_professional_draft',
      public_name: 'Counsel',
      specialization: 'Refugee law',
      country_of_practice: 'Kenya',
    }))

    expect(response.status).toBe(400)
    expect(mocks.createLegalProfessionalDraft).not.toHaveBeenCalled()
  })

  it('creates an unverified profile draft only after consent is confirmed', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(moderator)
    mocks.createLegalProfessionalDraft.mockResolvedValue({ id: professionalId, verified: false })

    const response = await POST(postRequest({
      action: 'create_professional_draft',
      public_name: 'Counsel',
      specialization: 'Refugee law',
      country_of_practice: 'Kenya',
      languages_spoken: ['en', 'sw'],
      provides_pro_bono: true,
      public_contact_url: 'https://example.test/contact',
      public_consent_confirmed: true,
    }))

    expect(response.status).toBe(201)
    expect(mocks.createLegalProfessionalDraft).toHaveBeenCalledWith(moderator.id, {
      publicName: 'Counsel',
      specialization: 'Refugee law',
      countryOfPractice: 'Kenya',
      languagesSpoken: ['en', 'sw'],
      providesProBono: true,
      publicContactUrl: 'https://example.test/contact',
    })
  })

  it('lets a moderator request second-person verification', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(moderator)
    mocks.verifyLegalProfessional.mockResolvedValue({ id: professionalId, verified: true })

    const response = await POST(postRequest({
      action: 'verify_professional',
      professional_id: professionalId,
    }))

    expect(response.status).toBe(200)
    expect(mocks.verifyLegalProfessional).toHaveBeenCalledWith(moderator.id, professionalId)
  })
})