import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST, GET } from '@/app/api/crisis-alerts/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/supabase', () => {
  const mockInsert = vi.fn().mockReturnValue({
    select: vi.fn().mockResolvedValue({ data: [{ id: 'new-alert' }], error: null })
  });
  const mockEq = vi.fn().mockResolvedValue({ data: [{ id: 'alert-1' }], error: null });
  const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });

  return {
    getAuthenticatedServerClient: vi.fn().mockResolvedValue({
      client: {
        from: vi.fn().mockReturnValue({
          select: mockSelect,
          insert: mockInsert
        })
      },
      user: { data: { user: { id: 'admin-user-id' } }, error: null },
    })
  }
})

vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return {
    ...actual,
    rateLimit: vi.fn().mockResolvedValue(null),
    requireRole: vi.fn().mockResolvedValue({ user: { id: 'admin-user-id', role: 'admin' }, error: null }),
    requireUser: vi.fn().mockResolvedValue({ user: { id: 'admin-user-id', role: 'admin' }, error: null })
  }
})

describe('Crisis Alerts API Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('GET /api/crisis-alerts should return active alerts', async () => {
    const req = new NextRequest('http://localhost/api/crisis-alerts?status=active')
    const response = await GET(req)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.alerts).toHaveLength(1)
    expect(data.alerts[0].id).toBe('alert-1')
  })

  it('POST /api/crisis-alerts should create an alert if admin', async () => {
    const req = new NextRequest('http://localhost/api/crisis-alerts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Major Earthquake',
        description: 'A 7.2 magnitude earthquake struck the coast.',
        severity_level: 'red',
        location_name: 'Coastal City',
        latitude: 35.0,
        longitude: -120.0,
        crisis_type: 'earthquake'
      })
    })

    const response = await POST(req)
    const data = await response.json()

    // Expect something that we know was mocked properly
    expect(response.status).toBe(201)
    expect(data.alert.id).toBe('new-alert')
  })
})
