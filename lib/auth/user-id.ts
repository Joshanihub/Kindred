import { createHash } from 'node:crypto'

const APPLICATION_NAMESPACE = Buffer.from('41b1bb2fe4294a13b412a82e65f02e54', 'hex')

export function getApplicationUserId(authUserId: string): string {
  if (!authUserId.trim()) {
    throw new Error('Authenticated user ID is required.')
  }

  const hash = createHash('sha1')
    .update(APPLICATION_NAMESPACE)
    .update(authUserId, 'utf8')
    .digest()
  const bytes = Buffer.from(hash.subarray(0, 16))
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.toString('hex')

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
