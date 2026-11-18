import { describe, expect, it } from 'vitest'
import { DISGUISE_PATTERN, SHIM_PATTERN } from '@/scripts/supabase-audit.mjs'

describe('Supabase elimination audit patterns', () => {
  it('detects the disguise pattern', () => {
    expect(DISGUISE_PATTERN.test('legacy-integration remains')).toBe(true)
    expect(DISGUISE_PATTERN.test('Neon database remains')).toBe(false)
  })

  it('detects Supabase-style chain methods only in source-like lines', () => {
    expect(SHIM_PATTERN.test(".eq('status', 'active')")).toBe(true)
    expect(SHIM_PATTERN.test(".in('status', ['active'])")).toBe(true)
    expect(SHIM_PATTERN.test('.single()')).toBe(true)
    expect(SHIM_PATTERN.test('eq(statusColumn, value)')).toBe(false)
  })
})
