import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'

const algorithm = 'aes-256-gcm'

function getKey() {
  const source = process.env.MEDICAL_RECORDS_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!source) {
    throw new Error('MEDICAL_RECORDS_ENCRYPTION_KEY is not configured')
  }

  return createHash('sha256').update(source).digest()
}

export function encryptJsonPayload(payload: unknown) {
  const iv = randomBytes(12)
  const cipher = createCipheriv(algorithm, getKey(), iv)
  const plaintext = JSON.stringify(payload)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  const combined = Buffer.concat([iv, authTag, encrypted]).toString('base64')

  return {
    encryptedPayload: combined,
    hash: createHash('sha256').update(plaintext).digest('hex'),
    keyId: 'medical-records-v1',
  }
}

export function decryptJsonPayload<T = unknown>(encryptedPayload?: string | null): T | null {
  if (!encryptedPayload) return null

  const combined = Buffer.from(encryptedPayload, 'base64')
  const iv = combined.subarray(0, 12)
  const authTag = combined.subarray(12, 28)
  const encrypted = combined.subarray(28)
  const decipher = createDecipheriv(algorithm, getKey(), iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8')

  return JSON.parse(decrypted) as T
}
