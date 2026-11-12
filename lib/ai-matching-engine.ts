import { withUserContext } from '@/lib/neon'

export interface MatchRequest {
  requestType: string
  userId: string
  requirements: Record<string, unknown>
  urgency: string
  location: string | Record<string, unknown> | undefined
  preferences: Record<string, unknown> | undefined
}

interface SupplyItem {
  id: string
  supply_type: string
  quantity: number
  unit: string
}

export interface SupplyMatch {
  request_id: string
  offer_id: string
  quantity_matched: number
}

export const aiMatchingEngine = {
  match: async (
    requests: readonly SupplyItem[],
    offers: readonly SupplyItem[],
  ): Promise<SupplyMatch[]> => {
    const remainingOfferQuantities = offers.map((offer) => offer.quantity)
    const matches: SupplyMatch[] = []

    for (const request of requests) {
      let remainingRequestQuantity = request.quantity

      for (const [index, offer] of offers.entries()) {
        const sameSupplyType = request.supply_type.trim().toLowerCase() === offer.supply_type.trim().toLowerCase()
        const sameUnit = request.unit.trim().toLowerCase() === offer.unit.trim().toLowerCase()
        if (!sameSupplyType || !sameUnit || remainingRequestQuantity <= 0) continue

        const quantityMatched = Math.min(remainingRequestQuantity, remainingOfferQuantities[index])
        if (quantityMatched <= 0) continue

        matches.push({
          request_id: request.id,
          offer_id: offer.id,
          quantity_matched: quantityMatched,
        })
        remainingRequestQuantity -= quantityMatched
        remainingOfferQuantities[index] -= quantityMatched
      }
    }

    return matches
  },
}

export async function findMatches(
  request: MatchRequest,
): Promise<SupplyMatch[]> {
  return withUserContext(request.userId, async (client) => {
    const [requestsResult, offersResult] = await Promise.all([
      client.query<SupplyItem>(
        `SELECT r.id, r.supply_type,
                GREATEST(r.quantity - COALESCE(used.quantity_used, 0), 0)::float8 AS quantity,
                r.unit
         FROM public.supply_requests r
         LEFT JOIN LATERAL (
           SELECT SUM(m.quantity_matched) AS quantity_used
           FROM public.supply_matches m
           WHERE m.request_id = r.id
             AND m.status IN ('pending', 'confirmed', 'in_transit', 'delivered')
         ) used ON true
         WHERE r.user_id = $1
           AND lower(trim(r.supply_type)) = lower(trim($2))
           AND r.status = 'open'
           AND r.quantity > COALESCE(used.quantity_used, 0)`,
        [request.userId, request.requestType],
      ),
      client.query<SupplyItem>(
        `SELECT o.id, o.supply_type,
                GREATEST(o.quantity - COALESCE(used.quantity_used, 0), 0)::float8 AS quantity,
                o.unit
         FROM public.supply_offers o
         LEFT JOIN LATERAL (
           SELECT SUM(m.quantity_matched) AS quantity_used
           FROM public.supply_matches m
           WHERE m.offer_id = o.id
             AND m.status IN ('pending', 'confirmed', 'in_transit', 'delivered')
         ) used ON true
         WHERE lower(trim(o.supply_type)) = lower(trim($1))
           AND o.status = 'available'
           AND o.quantity > COALESCE(used.quantity_used, 0)`,
        [request.requestType],
      ),
    ])

    return aiMatchingEngine.match(requestsResult.rows, offersResult.rows)
  })
}
