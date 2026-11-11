import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('@/lib/neon', () => ({
  withUserContext: mocks.withUserContext,
}))

import {
  createAwarenessUpdate,
  getAwarenessUpdates,
} from '@/lib/db/awareness-updates'

const update = {
  id: '33333333-3333-4333-8333-333333333333',
  cause_id: '22222222-2222-4222-8222-222222222222',
  cause: { id: '22222222-2222-4222-8222-222222222222', name: 'Emergency relief' },
  title: 'Relief update',
  content: 'Verified response update.',
  verified: true,
}

describe('awareness update repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.withUserContext.mockImplementation(
      async (_userId, operation) => operation({ query: mocks.query }),
    )
    mocks.query.mockResolvedValue({ rows: [{ update }], rowCount: 1 })
  })

  it('uses anonymous database context and filters public results to verified updates', async () => {
    const result = await getAwarenessUpdates({ limit: 10 })

    expect(result).toEqual([update])
    expect(mocks.withUserContext).toHaveBeenCalledWith(null, expect.any(Function))
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE update_row.verified = true'),
      [null, null, 10],
    )
  })

  it('sets the authenticated moderator context when creating an update', async () => {
    const userId = '11111111-1111-4111-8111-111111111111'
    const result = await createAwarenessUpdate(userId, {
      causeId: update.cause_id,
      title: update.title,
      content: update.content,
      summary: null,
      sourceName: null,
      sourceUrl: null,
      impactMetric: null,
    })

    expect(result).toEqual(update)
    expect(mocks.withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO public.awareness_updates'),
      [
        update.cause_id,
        update.title,
        update.content,
        null,
        null,
        null,
        null,
      ],
    )
    expect(mocks.query.mock.calls[0]?.[0]).toContain('to_jsonb(inserted)')
  })
})
