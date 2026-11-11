import { describe, it, expect } from 'vitest'
import { aiMatchingEngine } from '@/lib/ai-matching-engine'

describe('AI Matching Engine Unit Tests', () => {
  it('should find exact matches based on supply type', async () => {
    const supplies = [
      { id: '1', supply_type: 'water', quantity: 100, unit: 'liters' },
      { id: '2', supply_type: 'blankets', quantity: 50, unit: 'items' },
    ]
    
    const demands = [
      { id: 'd1', supply_type: 'water', quantity: 50, unit: 'liters' },
    ]

    await expect(aiMatchingEngine.match(supplies, demands)).resolves.toEqual([
      {
        request_id: '1',
        offer_id: 'd1',
        quantity_matched: 50,
      },
      {
        request_id: '2',
        offer_id: 'd1',
        quantity_matched: 50,
      },
    ])
  })

  it('returns no matches when there are no available offers', async () => {
    const supplies = [{ id: '1', supply_type: 'water', quantity: 100, unit: 'liters' }]

    await expect(aiMatchingEngine.match(supplies, [])).resolves.toEqual([])
  })
})
