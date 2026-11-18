import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/postgres', () => ({
  createRequestDatabase: vi.fn().mockResolvedValue({
    client: {},
    user: { data: { user: { id: 'test-user-id' } }, error: null },
  }),
}))

describe('API Routes Configuration', () => {
  it('should have properly mocked Neon database clients', async () => {
    const { createRequestDatabase } = await import('@/lib/postgres')
    
    expect(createRequestDatabase).toBeDefined()
    
    // Create a mock Request
    const req = new Request('http://localhost/api/test')
    const { user } = await createRequestDatabase(req)
    expect(user.data.user!.id).toBe('test-user-id')
  })
})
