import { beforeEach, describe, expect, it, vi } from 'vitest'

const { withUserContext, query } = vi.hoisted(() => ({
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/neon', () => ({ getSql: vi.fn(), withUserContext }))

import { encryptJsonPayload } from '@/lib/server-encryption'
import { listMissingPersons } from '@/lib/db/family-safety'

describe('family safety repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
  })

  it('does not expose reporter contact fields in public missing-person results', async () => {
    const encrypted = encryptJsonPayload({
      first_name: 'Alex',
      last_name: 'Example',
      age: null,
      gender: null,
      description: 'Last seen near the shelter.',
      last_seen_location: 'North district',
      photo_url: null,
      reporter_contact_phone: '+15551234567',
      reporter_contact_email: 'reporter@example.test',
      relationship: 'Sibling',
    })
    query.mockResolvedValue({
      rows: [{
        id: 'missing-1',
        reported_by_user_id: '550e8400-e29b-41d4-a716-446655440000',
        encrypted_personal_data: encrypted.encryptedPayload,
        personal_data_hash: encrypted.hash,
        status: 'missing',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      }],
    })

    const people = await listMissingPersons()

    expect(people).toHaveLength(1)
    expect(people[0]).toMatchObject({
      id: 'missing-1',
      first_name: 'Alex',
      last_name: 'Example',
      last_seen_location: 'North district',
    })
    expect(people[0]).not.toHaveProperty('reporter_contact_phone')
    expect(people[0]).not.toHaveProperty('reporter_contact_email')
    expect(people[0]).not.toHaveProperty('relationship')
    expect(withUserContext).toHaveBeenCalledWith(null, expect.any(Function))
  })
})
