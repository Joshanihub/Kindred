import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/donations/route'
import { NextRequest } from 'next/server'

// Mocks
const mockSingle = vi.fn()
const mockInsert = vi.fn()

vi.mock('@/lib/supabase', () => ({
  getAuthenticatedServerClient: vi.fn().mockResolvedValue({
    client: {},
    user: { data: { user: { id: 'test-user-id' } }, error: null },
  }),
  getAdminClient: vi.fn().mockReturnValue({
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: (...args: any[]) => mockSingle(...args),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
        })
      }),
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: (...args: any[]) => mockInsert(...args)
        })
      })
    })
  })
}))

vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal() as any
  return {
    ...actual,
    rateLimit: vi.fn().mockResolvedValue(null),
    requireUser: vi.fn().mockResolvedValue({ user: { id: 'test-user-id', role: 'user' }, error: null })
  }
})

vi.mock('@/lib/external-apis', () => ({
  safeStripeCreatePaymentIntent: vi.fn().mockResolvedValue({
    id: 'pi_test123',
    client_secret: 'secret_test',
    amount: 5000,
    status: 'requires_payment_method'
  })
}))

describe('Donations API Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Default mock implementation (success)
    mockSingle.mockResolvedValue({ data: { id: 'campaign-123' }, error: null })
    mockInsert.mockResolvedValue({ data: { id: 'donation-123' }, error: null })
  })

  it('should process a valid donation request', async () => {
    const req = new NextRequest('http://localhost/api/donations', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        campaignId: '123e4567-e89b-12d3-a456-426614174000',
        amount: 50,
        anonymous: false,
        donorEmail: 'test@example.com'
      })
    })

    const response = await POST(req) as any
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.donationId).toBe('donation-123')
    expect(data.clientSecret).toBe('secret_test')
    expect(data.status).toBe('requires_payment_method')
  })

  it('should return 404 if campaign is not found', async () => {
    // Override mock to simulate campaign not found
    mockSingle.mockResolvedValueOnce({ data: null, error: null })

    const req = new NextRequest('http://localhost/api/donations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        campaignId: '123e4567-e89b-12d3-a456-426614174000',
        amount: 50,
      })
    })

    const response = await POST(req) as any
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data.error).toBe('Campaign not found')
  })
  
  it('should fail validation on negative amount', async () => {
    const req = new NextRequest('http://localhost/api/donations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        campaignId: '123e4567-e89b-12d3-a456-426614174000',
        amount: -10, // Invalid
      })
    })

    const response = await POST(req) as any
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBeDefined()
  })
})
