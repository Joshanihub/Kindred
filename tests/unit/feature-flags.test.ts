import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  withUserContext: vi.fn(),
}))

vi.mock('@/lib/neon', () => ({
  withUserContext: mocks.withUserContext,
}))

const enabledFlag = {
  id: 'a1f635bf-5a11-4cf4-a5d7-591cf89fb894',
  name: 'tier_3_ai_matching',
  is_enabled: true,
  rollout_percentage: 0,
}

describe('Neon feature flags', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    mocks.withUserContext.mockResolvedValue({ rows: [enabledFlag] })
  })

  it('loads public feature flags from Neon and caches the result', async () => {
    const { getFeatureFlags } = await import('@/lib/feature-flags')

    await expect(getFeatureFlags()).resolves.toEqual({
      [enabledFlag.name]: enabledFlag,
    })
    await getFeatureFlags()

    expect(mocks.withUserContext).toHaveBeenCalledOnce()
    expect(mocks.withUserContext).toHaveBeenCalledWith(null, expect.any(Function))
  })

  it('evaluates enabled, disabled, and unknown flags', async () => {
    mocks.withUserContext.mockResolvedValue({
      rows: [
        enabledFlag,
        {
          ...enabledFlag,
          id: 'f4389e51-af56-45a0-8111-ad2cddda3575',
          name: 'tier_4_blockchain',
          is_enabled: false,
          rollout_percentage: 0,
        },
      ],
    })
    const { isFeatureEnabled } = await import('@/lib/feature-flags')

    await expect(isFeatureEnabled('tier_3_ai_matching')).resolves.toBe(true)
    await expect(isFeatureEnabled('tier_4_blockchain')).resolves.toBe(false)
    await expect(isFeatureEnabled('missing-flag')).resolves.toBe(false)
  })

  it('surfaces Neon read failures instead of silently reusing stale flags', async () => {
    const failure = new Error('Neon is unavailable')
    mocks.withUserContext.mockRejectedValue(failure)
    const { getFeatureFlags } = await import('@/lib/feature-flags')

    await expect(getFeatureFlags()).rejects.toBe(failure)
  })
})
