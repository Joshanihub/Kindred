import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchReliefWebCrises } from '@/lib/crisis-data-providers'

describe('ReliefWeb crisis payload validation', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('maps a valid response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: [{
        id: 42,
        fields: {
          title: 'Flooding in Region',
          body: '<p>Severe flooding</p>',
          url: 'https://reliefweb.int/report/example',
          date: { created: '2026-11-11T00:00:00Z' },
          country: [{ name: 'Exampleland' }],
          disaster_type: [{ name: 'Flood' }],
        },
      }],
    }), { status: 200 })))

    await expect(fetchReliefWebCrises()).resolves.toEqual([{
      id: 'reliefweb:42',
      title: 'Flooding in Region',
      description: 'Severe flooding',
      crisis_type: 'Flood',
      severity_level: 'medium',
      location_name: 'Exampleland',
      source_name: 'ReliefWeb',
      source_url: 'https://reliefweb.int/report/example',
      published_at: '2026-11-11T00:00:00Z',
    }])
  })

  it('rejects a response with missing data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })))

    await expect(fetchReliefWebCrises()).rejects.toThrow()
  })

  it('rejects a malformed report', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: [{ id: 42, fields: { url: 'https://reliefweb.int/report/example' } }],
    }), { status: 200 })))

    await expect(fetchReliefWebCrises()).rejects.toThrow()
  })
})
