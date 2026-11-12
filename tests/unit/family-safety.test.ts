import { beforeEach, describe, expect, it, vi } from 'vitest'

const { withUserContext, query } = vi.hoisted(() => ({
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/neon', () => ({ getSql: vi.fn(), withUserContext }))

import { encryptJsonPayload } from '@/lib/server-encryption'
import {
  createFamilyConnection,
  createSafetyCheckin,
  listFamilyData,
  listMissingPersons,
} from '@/lib/db/family-safety'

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

  it('encrypts family relationship labels before storing them', async () => {
    const encrypted = encryptJsonPayload({ relation: 'Sibling' })
    query.mockResolvedValue({
      rows: [{
        id: 'family-1',
        user_id: '550e8400-e29b-41d4-a716-446655440000',
        family_member_id: '550e8400-e29b-41d4-a716-446655440001',
        relation: 'encrypted',
        encrypted_relation: encrypted.encryptedPayload,
        relation_key_id: encrypted.keyId,
        status: 'accepted',
        is_safe: true,
        last_contact: null,
        created_at: '2026-01-01T00:00:00.000Z',
      }],
    })

    const family = await createFamilyConnection(
      '550e8400-e29b-41d4-a716-446655440000',
      '550e8400-e29b-41d4-a716-446655440001',
      'Sibling',
    )

    expect(family?.relation).toBe('Sibling')
    expect(query.mock.calls[0]?.[1]).not.toContain('Sibling')
    expect(query.mock.calls[0]?.[1]?.[2]).not.toBe('Sibling')
  })

  it('returns the original persisted check-in when Twilio retries a message', async () => {
    const encrypted = encryptJsonPayload({ location: null, message: 'I am safe' })
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{
          id: 'checkin-1',
          user_id: '550e8400-e29b-41d4-a716-446655440000',
          crisis_id: null,
          status: 'safe',
          encrypted_details: encrypted.encryptedPayload,
          details_hash: encrypted.hash,
          sent_via: 'sms',
          provider_message_id: 'SM0123456789abcdef0123456789abcdef',
          created_at: '2026-01-01T00:00:00.000Z',
        }],
      })

    const checkin = await createSafetyCheckin(
      '550e8400-e29b-41d4-a716-446655440000',
      {
        status: 'safe',
        message: 'I am safe',
        sentVia: 'sms',
        providerMessageId: 'SM0123456789abcdef0123456789abcdef',
      },
    )

    expect(query).toHaveBeenCalledTimes(2)
    expect(checkin).toMatchObject({ id: 'checkin-1', message: 'I am safe', sent_via: 'sms' })
  })

  it('continues reading legacy family rows during the schema rollout', async () => {
    query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{
          id: 'family-legacy',
          user_id: '550e8400-e29b-41d4-a716-446655440000',
          family_member_id: '550e8400-e29b-41d4-a716-446655440001',
          relation: 'Sibling',
          encrypted_relation: null,
          relation_key_id: null,
          status: 'accepted',
          is_safe: true,
          last_contact: null,
          created_at: '2026-01-01T00:00:00.000Z',
        }],
      })

    const data = await listFamilyData('550e8400-e29b-41d4-a716-446655440000')

    expect(data.family[0]?.relation).toBe('Sibling')
  })
})
