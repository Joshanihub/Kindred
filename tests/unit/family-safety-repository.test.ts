import { beforeEach, describe, expect, it, vi } from 'vitest'

const { sql } = vi.hoisted(() => ({ sql: vi.fn() }))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/neon', () => ({ getSql: () => sql, withUserContext: vi.fn() }))
vi.mock('@/lib/server-encryption', () => ({
  decryptJsonPayload: vi.fn(),
  encryptJsonPayload: vi.fn(),
}))

import { findUserIdByPhone } from '@/lib/db/family-safety'

const userId = '550e8400-e29b-41d4-a716-446655440000'

describe('family safety repository phone lookup', () => {
  beforeEach(() => vi.clearAllMocks())

  it('matches formatted stored numbers against the canonical inbound number', async () => {
    sql.mockResolvedValue([{ id: userId }])

    await expect(findUserIdByPhone('+15551234567')).resolves.toBe(userId)

    const [query, phone] = sql.mock.calls[0]
    expect(query.join('')).toContain("regexp_replace(phone_number, '[^0-9+]', '', 'g')")
    expect(phone).toBe('+15551234567')
  })

  it('rejects ambiguous normalized phone matches', async () => {
    sql.mockResolvedValue([{ id: userId }, { id: '550e8400-e29b-41d4-a716-446655440001' }])

    await expect(findUserIdByPhone('+15551234567')).resolves.toBeNull()
  })
})