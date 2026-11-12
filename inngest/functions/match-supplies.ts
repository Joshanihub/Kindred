import { inngest } from '@/inngest/client'
import { aiMatchingEngine } from '@/lib/ai-matching-engine'
import { withUserContext } from '@/lib/neon'
import { z } from 'zod'

export const supplyCreatedEventSchema = z.object({
  crisis_id: z.union([z.literal('global'), z.string().uuid()]),
  supply_id: z.string().uuid().optional(),
})

type SupplyItem = {
  id: string
  supply_type: string
  quantity: number
  unit: string
}

export const matchSupplies = inngest.createFunction(
  { id: 'match-supplies', retries: 5, idempotency: 'event.id', triggers: [{ event: 'supply.created' }] },
  async ({ event, step }) => {
    const { crisis_id: crisisId } = supplyCreatedEventSchema.parse(event.data)

    const matchCount = await step.run('match-and-store', async () => {
      return withUserContext(null, async (client) => {
        const crisisFilter = crisisId === 'global' ? null : crisisId
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtext('accord-supply-matching'))",
        )
        const requestResult = await client.query<SupplyItem>(
          `SELECT id, supply_type, quantity::float8 AS quantity, unit
           FROM public.supply_requests
           WHERE status = 'open' AND ($1::uuid IS NULL OR crisis_id = $1)
           ORDER BY id
           LIMIT 100
           `,
          [crisisFilter],
        )
        const offerResult = await client.query<SupplyItem>(
          `SELECT id, supply_type, quantity::float8 AS quantity, unit
           FROM public.supply_offers
           WHERE status = 'available' AND ($1::uuid IS NULL OR crisis_id = $1)
           ORDER BY id
           LIMIT 100
           `,
          [crisisFilter],
        )

        const [requestUsage, offerUsage] = await Promise.all([
          client.query<{ request_id: string; quantity_used: number }>(
            `SELECT request_id, SUM(quantity_matched)::float8 AS quantity_used
             FROM public.supply_matches
             WHERE request_id = ANY($1::uuid[])
               AND status IN ('pending', 'confirmed', 'in_transit', 'delivered')
             GROUP BY request_id`,
            [requestResult.rows.map((request) => request.id)],
          ),
          client.query<{ offer_id: string; quantity_used: number }>(
            `SELECT offer_id, SUM(quantity_matched)::float8 AS quantity_used
             FROM public.supply_matches
             WHERE offer_id = ANY($1::uuid[])
               AND status IN ('pending', 'confirmed', 'in_transit', 'delivered')
             GROUP BY offer_id`,
            [offerResult.rows.map((offer) => offer.id)],
          ),
        ])
        const requestUsageById = new Map(requestUsage.rows.map((row) => [row.request_id, row.quantity_used]))
        const offerUsageById = new Map(offerUsage.rows.map((row) => [row.offer_id, row.quantity_used]))
        const requests = requestResult.rows
          .map((request) => ({
            ...request,
            quantity: Math.max(0, request.quantity - (requestUsageById.get(request.id) ?? 0)),
          }))
          .filter((request) => request.quantity > 0)
        const offers = offerResult.rows
          .map((offer) => ({
            ...offer,
            quantity: Math.max(0, offer.quantity - (offerUsageById.get(offer.id) ?? 0)),
          }))
          .filter((offer) => offer.quantity > 0)
        const matches = await aiMatchingEngine.match(requests, offers)

        if (matches.length === 0) return 0

        const inserted = await client.query(
          `INSERT INTO public.supply_matches (request_id, offer_id, quantity_matched, status)
           SELECT matched.request_id, matched.offer_id, matched.quantity_matched, 'pending'
           FROM jsonb_to_recordset($1::jsonb) AS matched(
             request_id uuid, offer_id uuid, quantity_matched double precision
           )
           ON CONFLICT DO NOTHING
           RETURNING id`,
          [JSON.stringify(matches)],
        )
        return inserted.rowCount ?? 0
      })
    })

    await step.sendEvent('notify-matches', {
      name: 'match.completed',
      data: { crisisId, matchCount },
    })

    return { matchCount }
  }
)
