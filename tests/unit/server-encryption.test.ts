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
    process.env.MEDICAL_RECORDS_ENCRYPTION_KEY = 'test-encryption-key'.repeat(3)

    const encrypted = encryptJsonPayload({ condition: 'test' })

    expect(decryptJsonPayload(encrypted.encryptedPayload)).toEqual({ condition: 'test' })
  })

  it('does not use database credentials as an encryption-key fallback', () => {
    delete process.env.MEDICAL_RECORDS_ENCRYPTION_KEY
    process.env.DATABASE_URL = 'postgresql://test:test@database.example.test/app'

    expect(() => encryptJsonPayload({ condition: 'test' })).toThrow(
      'MEDICAL_RECORDS_ENCRYPTION_KEY is not configured',
    )
  })
})
