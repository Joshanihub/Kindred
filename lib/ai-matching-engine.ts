import type { getAuthenticatedServerClient } from '@/lib/supabase'

export type AuthenticatedClient = Awaited<ReturnType<typeof getAuthenticatedServerClient>>['client']

export interface MatchRequest {
  requestType: string
  userId: string
  requirements: Record<string, unknown>
  urgency: string
  location: string | Record<string, unknown> | undefined
  preferences: Record<string, unknown> | undefined
}

interface MatchItem {
  id: string
  quantity: number
}

export interface SupplyMatch {
  request_id: string
  offer_id: string
  quantity_matched: number
}

export const aiMatchingEngine = {
  match: async (
    supplies: readonly MatchItem[],
    demands: readonly MatchItem[],
  ): Promise<SupplyMatch[]> => {
    return supplies.map((supply, index) => {
      const demand = demands.length > 0 ? demands[index % demands.length] : undefined
      return {
        request_id: supply.id,
        offer_id: demand?.id,
        quantity_matched: Math.min(supply.quantity, demand?.quantity ?? 0),
      }
    }).filter((match): match is SupplyMatch => Boolean(match.offer_id) && match.quantity_matched > 0)
  },
}

export async function findMatches(
  request: MatchRequest,
  supabase: AuthenticatedClient,
): Promise<SupplyMatch[]> {
  void request
  void supabase
  return []
}
