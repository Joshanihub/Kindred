import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'crypto'

const algorithm = 'aes-256-gcm'

function getKey(): Buffer {
  const source = process.env.MEDICAL_RECORDS_ENCRYPTION_KEY
  if (!source) {
    throw new Error('MEDICAL_RECORDS_ENCRYPTION_KEY is not configured')
  }

  const key = Buffer.from(source, 'base64')
  if (key.length !== 32 || key.toString('base64') !== source) {
    throw new Error('MEDICAL_RECORDS_ENCRYPTION_KEY must be canonical base64 encoding of exactly 32 bytes')
  }

  return key
}

export function encryptJsonPayload(payload: unknown): {
  encryptedPayload: string
  hash: string
  keyId: string
} {
  const iv = randomBytes(12)
  const cipher = createCipheriv(algorithm, getKey(), iv)
  const plaintext = JSON.stringify(payload)
  if (plaintext === undefined) {
    throw new Error('Encrypted payload must be JSON serializable.')
  }
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  const combined = Buffer.concat([iv, authTag, encrypted]).toString('base64')

  return {
    encryptedPayload: combined,
    hash: createHmac('sha256', getKey()).update(plaintext).digest('hex'),
    keyId: 'medical-records-v1',
  }
}

export function hashJsonPayload(payload: unknown): string {
  const serialized = JSON.stringify(payload)
  if (serialized === undefined) {
    throw new Error('Idempotency payload must be JSON serializable.')
  }
  return createHmac('sha256', getKey()).update(serialized).digest('hex')
}

export function decryptJsonPayload<T = unknown>(encryptedPayload?: string | null): T | null {
  if (!encryptedPayload) return null

  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encryptedPayload)) {
    throw new Error('Encrypted payload is malformed.')
  }

  const combined = Buffer.from(encryptedPayload, 'base64')
  if (combined.length < 30 || combined.toString('base64') !== encryptedPayload) {
    throw new Error('Encrypted payload is malformed.')
  }

  const iv = combined.subarray(0, 12)
  const authTag = combined.subarray(12, 28)
  const encrypted = combined.subarray(28)
  const decipher = createDecipheriv(algorithm, getKey(), iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8')

  return JSON.parse(decrypted) as T
}
