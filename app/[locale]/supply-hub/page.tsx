'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MapPin, Package, Plus } from 'lucide-react'

interface SupplyItem {
  id: string
  supply_type: string
  quantity: number
  unit: string
  location_name: string
  description: string
  urgency_level?: string
  status: string
}

export default function SupplyHubPage() {
  const t = useTranslations()
  const [requests, setRequests] = useState<SupplyItem[]>([])
  const [offers, setOffers] = useState<SupplyItem[]>([])
  const [tab, setTab] = useState<'requests' | 'offers'>('requests')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchSupplies()
  }, [tab])

  async function fetchSupplies() {
    try {
      setLoading(true)
      const endpoint = tab === 'requests' ? 'requests' : 'offers'
      const response = await fetch(`/api/supply-matching?type=${endpoint}`)
      const data = await response.json()
      if (tab === 'requests') {
        setRequests(data.requests || [])
      } else {
        setOffers(data.offers || [])
      }
    } catch (error) {
      console.error('Failed to fetch supplies:', error)
    } finally {
      setLoading(false)
    }
  }

  const items = tab === 'requests' ? requests : offers

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <Package className="w-8 h-8" />
            Supply Coordination Hub
          </h1>
          <p className="text-muted-foreground">
            Match supplies with those who need them. Reduce waste, maximize impact.
          </p>
        </div>

        {/* Tabs and Action */}
        <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
          <div className="flex gap-2">
            <Button
              onClick={() => setTab('requests')}
              variant={tab === 'requests' ? 'default' : 'outline'}
            >
              Requests ({requests.length})
            </Button>
            <Button
              onClick={() => setTab('offers')}
              variant={tab === 'offers' ? 'default' : 'outline'}
            >
              Offers ({offers.length})
            </Button>
          </div>
          <Button className="gap-2">
            <Plus className="w-4 h-4" />
            Post {tab === 'requests' ? 'Request' : 'Offer'}
          </Button>
        </div>

        {/* Items List */}
        {loading ? (
          <div className="flex justify-center h-64">
            <p className="text-muted-foreground">Loading supplies...</p>
          </div>
        ) : items.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No {tab} yet</p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((item) => (
              <Card key={item.id} className="p-6 hover:shadow-lg transition">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-xl font-bold capitalize">{item.supply_type}</h3>
                    <p className="text-sm text-muted-foreground">
                      {item.quantity} {item.unit}
                    </p>
                  </div>
                  {tab === 'requests' && (
                    <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                      item.urgency_level === 'critical' ? 'bg-red-100 text-red-900' :
                      item.urgency_level === 'high' ? 'bg-orange-100 text-orange-900' :
                      'bg-blue-100 text-blue-900'
                    }`}>
                      {item.urgency_level || 'Normal'}
                    </span>
                  )}
                </div>

                <p className="text-sm text-foreground mb-3 flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {item.location_name}
                </p>

                <p className="text-sm mb-4">{item.description}</p>

                <div className="flex gap-2">
                  <Button size="sm">
                    {tab === 'requests' ? 'Offer Supply' : 'Request This'}
                  </Button>
                  <Button size="sm" variant="outline">Details</Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Info Section */}
        <Card className="p-6 mt-8 bg-primary/5 border-primary/20">
          <h3 className="text-lg font-bold mb-2">How It Works</h3>
          <ol className="text-sm space-y-2 text-muted-foreground">
            <li>1. Post what you need or what you can offer</li>
            <li>2. System matches requests with offers nearby</li>
            <li>3. Confirm delivery details with matched partner</li>
            <li>4. Coordinate pickup/delivery logistics</li>
            <li>5. Verify arrival and share impact</li>
          </ol>
        </Card>
      </div>
    </div>
  )
}
