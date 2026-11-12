import { beforeEach, describe, expect, it, vi } from 'vitest'

const { withUserContext, query } = vi.hoisted(() => ({
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/neon', () => ({ withUserContext }))

import { decryptJsonPayload, encryptJsonPayload } from '@/lib/server-encryption'
import { createMedicalRecord, getMedicalHistory, getMedicalRecord, updateMedicalRecord } from '@/lib/db/medical'

const userId = '550e8400-e29b-41d4-a716-446655440000'
const recordId = '550e8400-e29b-41d4-a716-446655440001'

describe('medical repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
  })

  it('encrypts record payloads before writing and returns the decrypted record', async () => {
    query.mockImplementationOnce(async (_sql, values) => ({
      rows: [{
        id: recordId,
        user_id: userId,
        encrypted_payload: values[1],
        encryption_key_id: values[3],
        last_updated: '2026-01-01T00:00:00.000Z',
        created_at: '2026-01-01T00:00:00.000Z',
      }],
    }))

    const record = await createMedicalRecord(userId, {
      blood_type: 'O+',
      allergies: ['penicillin'],
    })

    expect(record).toMatchObject({
      id: recordId,
      record_encrypted: true,
      decrypted: { blood_type: 'O+', allergies: ['penicillin'] },
    })
    expect(query.mock.calls[0]?.[1]).not.toContain('penicillin')
  })

  it('returns history only after an active owner or provider grant is found', async () => {
    const encrypted = encryptJsonPayload({
      event_type: 'appointment',
      event_date: '2026-01-01T00:00:00.000Z',
      description: 'Private clinical note',
      provider_name: 'Clinic',
      provider_location: 'North district',
      documents: null,
    })
    query
      .mockResolvedValueOnce({ rows: [{ access_level: 'view_only' }] })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({
        rows: [{
          id: 'event-1',
          record_id: recordId,
          event_type: 'encrypted',
          encrypted_payload: encrypted.encryptedPayload,
          encryption_key_id: encrypted.keyId,
          created_at: '2026-01-01T00:00:00.000Z',
        }],
      })

    const history = await getMedicalHistory(userId, recordId)

    expect(history).toMatchObject([{
      event_type: 'appointment',
      decrypted: { description: 'Private clinical note', provider_name: 'Clinic' },
    }])
    expect(query.mock.calls[0]?.[0]).toContain('grant_row.expires_at > now()')
    expect(query.mock.calls[1]?.[0]).toContain('record_medical_access')
    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
  })

  it('loads a provider-shared record only through the active grant policy and records access', async () => {
    const encrypted = encryptJsonPayload({ blood_type: 'O+' })
    query
      .mockResolvedValueOnce({
        rows: [{
          id: recordId,
          user_id: '550e8400-e29b-41d4-a716-446655440002',
          encrypted_payload: encrypted.encryptedPayload,
          encryption_key_id: encrypted.keyId,
          last_updated: '2026-01-01T00:00:00.000Z',
          created_at: '2026-01-01T00:00:00.000Z',
        }],
      })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })

    const record = await getMedicalRecord(userId, recordId)

    expect(record?.decrypted).toEqual({ blood_type: 'O+' })
    expect(query.mock.calls[0]?.[0]).toContain('public.has_medical_access(record_row.id)')
    expect(query.mock.calls[0]?.[1]).toEqual([userId, recordId])
    expect(query.mock.calls[1]?.[0]).toContain('record_medical_access')
    expect(query.mock.calls[1]?.[1]).toEqual([recordId])
  })

  it('preserves encrypted fields on partial record updates and never writes plaintext', async () => {
    const existing = encryptJsonPayload({
      blood_type: 'O+',
      allergies: ['penicillin'],
      chronic_conditions: ['asthma'],
    })
    query
      .mockResolvedValueOnce({
        rows: [{
          id: recordId,
          user_id: userId,
          encrypted_payload: existing.encryptedPayload,
          encryption_key_id: existing.keyId,
          last_updated: '2026-01-01T00:00:00.000Z',
          created_at: '2026-01-01T00:00:00.000Z',
        }],
      })
      .mockImplementationOnce(async (_sql, values) => ({
        rows: [{
          id: recordId,
          user_id: userId,
          encrypted_payload: values[2],
          encryption_key_id: values[4],
          last_updated: '2026-01-02T00:00:00.000Z',
          created_at: '2026-01-01T00:00:00.000Z',
        }],
      }))

    const record = await updateMedicalRecord(userId, recordId, { medications: ['inhaler'] })
    const updatedValues = query.mock.calls[1]?.[1] as unknown[]

    expect(record?.decrypted).toEqual({
      blood_type: 'O+',
      allergies: ['penicillin'],
      chronic_conditions: ['asthma'],
      medications: ['inhaler'],
    })
    expect(updatedValues).not.toContain('penicillin')
    expect(decryptJsonPayload(updatedValues[2] as string)).toMatchObject({
      blood_type: 'O+',
      medications: ['inhaler'],
    })
  })

  it('does not update a record owned by another user', async () => {
    query.mockResolvedValueOnce({ rows: [] })

    const record = await updateMedicalRecord(userId, recordId, { blood_type: 'A+' })

    expect(record).toBeNull()
    expect(query).toHaveBeenCalledTimes(1)
  })
})
