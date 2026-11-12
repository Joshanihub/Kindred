import { SupplyHubClient } from '@/components/supply-hub-client'
import { listSupplyOffers, listSupplyRequests } from '@/lib/db/supply-matching'

export const dynamic = 'force-dynamic'

export default async function SupplyHubPage() {
  const [initialRequests, initialOffers] = await Promise.all([
    listSupplyRequests(),
    listSupplyOffers(),
  ])

  return (
    <SupplyHubClient
      initialRequests={initialRequests}
      initialOffers={initialOffers}
    />
  )
}
