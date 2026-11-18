import { describe, expect, it } from 'vitest'
import { DISGUISE_PATTERN, SHIM_PATTERN } from '@/scripts/supabase-audit.mjs'
import { KINDS } from '@/scripts/supabase-surface-patterns.mjs'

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

  it('detects variable and dynamic surface patterns with negatives', () => {
    expect(KINDS.channelAny.test(".channel(channelName)")).toBe(true)
    expect(KINDS.channelAny.test('realtimeClient.connect()')).toBe(false)
    expect(KINDS.realtimeOn.test(".on('postgres_changes', callback)")).toBe(true)
    expect(KINDS.realtimeOn.test(".on('broadcast', callback)")).toBe(false)
    expect(KINDS.dynamicTable.test('.from(tableName)')).toBe(true)
    expect(KINDS.dynamicTable.test(".from('users')")).toBe(false)
    expect(KINDS.storageAny.test(".storage.from('documents')")).toBe(true)
    expect(KINDS.storageAny.test('const storageEnabled = true')).toBe(false)
  })
})
