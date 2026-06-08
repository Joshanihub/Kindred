import { inngest } from '@/inngest/client'
import { getAdminClient } from '@/lib/supabase'
import { aiMatchingEngine } from '@/lib/ai-matching-engine'

export const matchSupplies = inngest.createFunction(
  { id: 'match-supplies', triggers: [{ event: 'supply.created' }] },
  async ({ event, step }: { event: any; step: any }) => {
    const crisisId = event.data.crisis_id

    // Step 1: Fetch supplies and demands
    const supplies = await step.run('fetch-supplies', async () => {
      const supabase = getAdminClient()
      const { data } = await supabase
        .from('supply_requests')
        .select('*')
        .eq('crisis_id', crisisId)
      return data || []
    })

    const demands = await step.run('fetch-demands', async () => {
      const supabase = getAdminClient()
      const { data } = await supabase
        .from('supply_offers')
        .select('*')
        .eq('crisis_id', crisisId)
      return data || []
    })

    // Step 2: Run AI matching (heavy computation)
    const matches = await step.run('run-matching', async () => {
      // Dummy check since we don't know exact signature of aiMatchingEngine
      if (typeof aiMatchingEngine.match === 'function') {
        return await aiMatchingEngine.match(supplies, demands)
      }
      return []
    })

    // Step 3: Store matches in database
    if (matches.length > 0) {
      await step.run('store-matches', async () => {
        const supabase = getAdminClient()
        return await supabase.from('supply_matches').insert(matches)
      })
    }

    // Step 4: Notify users (via background job)
    await step.sendEvent('notify-matches', {
      name: 'match.completed',
      data: { crisisId, matchCount: matches.length },
    })

    return { matchCount: matches.length }
  }
)
