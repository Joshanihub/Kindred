import 'server-only'

import { withUserContext } from '@/lib/neon'

export type SupplyListing = {
  id: string
  crisis_id: string | null
  supply_type: string
  quantity: number
  unit: string
  location_name: string
  description: string | null
  urgency_level: string | null
  status: string
  created_at: string
}

export function listSupplyRequests(): Promise<SupplyListing[]> {
  return withUserContext(null, async (client) => {
    const result = await client.query<SupplyListing>(
      `SELECT id, crisis_id, supply_type, quantity::float8 AS quantity, unit,
              location_name, description, urgency_level, status, created_at::text AS created_at
       FROM public.supply_requests
       WHERE status = 'open'
       ORDER BY created_at DESC
       LIMIT 100`,
    )
    return result.rows
  })
}

export function listSupplyOffers(): Promise<SupplyListing[]> {
  return withUserContext(null, async (client) => {
    const result = await client.query<SupplyListing>(
      `SELECT id, crisis_id, supply_type, quantity::float8 AS quantity, unit,
              location_name, description, NULL::text AS urgency_level, status,
              created_at::text AS created_at
       FROM public.supply_offers
       WHERE status = 'available'
       ORDER BY created_at DESC
       LIMIT 100`,
    )
    return result.rows
  })
}