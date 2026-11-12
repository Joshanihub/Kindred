import { afterEach, describe, expect, it } from 'vitest'
import { decryptJsonPayload, encryptJsonPayload } from '@/lib/server-encryption'

const originalEncryptionKey = process.env.MEDICAL_RECORDS_ENCRYPTION_KEY

afterEach(() => {
  if (originalEncryptionKey === undefined) {
    delete process.env.MEDICAL_RECORDS_ENCRYPTION_KEY
  } else {
    process.env.MEDICAL_RECORDS_ENCRYPTION_KEY = originalEncryptionKey
  }
})

describe('medical-record encryption', () => {
  it('encrypts and decrypts payloads with the dedicated encryption key', () => {
    process.env.MEDICAL_RECORDS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

    const encrypted = encryptJsonPayload({ condition: 'test' })

    expect(decryptJsonPayload(encrypted.encryptedPayload)).toEqual({ condition: 'test' })
  })

  it('rejects keys that are not canonical base64 for exactly 32 bytes', () => {
    for (const invalidKey of ['short', Buffer.alloc(31, 1).toString('base64'), `${Buffer.alloc(32, 1).toString('base64')} `]) {
      process.env.MEDICAL_RECORDS_ENCRYPTION_KEY = invalidKey
      expect(() => encryptJsonPayload({ condition: 'test' })).toThrow(
        'MEDICAL_RECORDS_ENCRYPTION_KEY must be canonical base64 encoding of exactly 32 bytes',
      )
    }
  })

  it('rejects malformed or tampered encrypted payloads', () => {
    process.env.MEDICAL_RECORDS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')
    expect(() => decryptJsonPayload('not-base64')).toThrow('Encrypted payload is malformed.')

    const encrypted = encryptJsonPayload({ condition: 'test' })
    const bytes = Buffer.from(encrypted.encryptedPayload, 'base64')
    bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 1
    expect(() => decryptJsonPayload(bytes.toString('base64'))).toThrow()
  })

  it('rejects values that cannot be represented as JSON', () => {
    process.env.MEDICAL_RECORDS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')
    expect(() => encryptJsonPayload(undefined)).toThrow('Encrypted payload must be JSON serializable.')
  })

  it('does not use database credentials as an encryption-key fallback', () => {
    delete process.env.MEDICAL_RECORDS_ENCRYPTION_KEY
    process.env.DATABASE_URL = 'postgresql://test:test@database.example.test/app'

    expect(() => encryptJsonPayload({ condition: 'test' })).toThrow(
      'MEDICAL_RECORDS_ENCRYPTION_KEY is not configured',
    )
  })
})
