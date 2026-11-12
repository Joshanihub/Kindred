import { describe, expect, it } from 'vitest'
import { supplyCreatedEventSchema } from '@/inngest/functions/match-supplies'

describe('supply.created event validation', () => {
  it('accepts a valid crisis ID', () => {
    expect(supplyCreatedEventSchema.parse({ crisis_id: '550e8400-e29b-41d4-a716-446655440000' })).toEqual({
      crisis_id: '550e8400-e29b-41d4-a716-446655440000',
    })
  })

  it('rejects missing event data', () => {
    expect(supplyCreatedEventSchema.safeParse(undefined).success).toBe(false)
  })

  it('rejects malformed crisis IDs', () => {
    expect(supplyCreatedEventSchema.safeParse({ crisis_id: '' }).success).toBe(false)
    expect(supplyCreatedEventSchema.safeParse({ crisis_id: '   ' }).success).toBe(false)
    expect(supplyCreatedEventSchema.safeParse({ crisis_id: 123 }).success).toBe(false)
  })
})
