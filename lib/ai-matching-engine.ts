import { getAdminClient } from '@/lib/supabase'

const supabase = getAdminClient()

export interface MatchRequest {
  requestType: string
  userId: string
  requirements: Record<string, any>
  urgency: string
  location: any
  preferences: any
}

export const aiMatchingEngine = {
  match: async (supplies: any[], demands: any[]) => {
    // Dummy implementation for tests
    return supplies.map((s: any, i: number) => ({
      request_id: s.id,
      offer_id: demands[i % demands.length]?.id,
      quantity_matched: Math.min(s.quantity, demands[i % demands.length]?.quantity || 0),
    })).filter((m: any) => m.offer_id && m.quantity_matched > 0)
  }
}

export async function findMatches(request: MatchRequest) {
  // Uses supabase internally
  const { data } = await supabase.from('supply_requests').select('*').limit(1)
  return []
}
