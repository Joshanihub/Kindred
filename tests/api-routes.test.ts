import { describe, it, expect, vi } from 'vitest'

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  getAuthenticatedServerClient: vi.fn().mockResolvedValue({
    client: {},
    user: { data: { user: { id: 'test-user-id' } }, error: null },
  }),
  getAdminClient: vi.fn().mockReturnValue({}),
}))

describe('API Routes Configuration', () => {
  it('should have properly mocked Supabase clients', async () => {
    const { getAuthenticatedServerClient, getAdminClient } = await import('@/lib/supabase')
    
    expect(getAdminClient).toBeDefined()
    expect(getAuthenticatedServerClient).toBeDefined()
    
    const adminClient = getAdminClient()
    expect(adminClient).toBeDefined()
    
    // Create a mock Request
    const req = new Request('http://localhost/api/test')
    const { user } = await getAuthenticatedServerClient(req)
    expect(user.data.user!.id).toBe('test-user-id')
  })
})
