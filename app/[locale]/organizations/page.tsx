'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MapPin, Phone, Globe, Star } from 'lucide-react'

interface Organization {
  id: string
  org_name: string
  org_type: string
  mission: string
  city: string
  country: string
  phone?: string
  website?: string
  rating?: number
}

export default function OrganizationsPage() {
  const t = useTranslations()
  const params = useParams()
  const locale = typeof params.locale === 'string' ? params.locale : 'en'
  const localizedHref = (path: string) => (locale === 'en' ? path : `/${locale}${path}`)
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)
  const [country, setCountry] = useState<string>('all')

  useEffect(() => {
    fetchOrganizations()
  }, [country])

  async function fetchOrganizations() {
    try {
      setLoading(true)
      const query = country !== 'all' ? `?country=${country}` : ''
      const response = await fetch(`/api/organizations${query}`)
      const data = await response.json()
      setOrganizations(data.organizations || [])
    } catch (error) {
      console.error('Failed to fetch organizations:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">
            Local Organizations Directory
          </h1>
          <p className="text-muted-foreground">
            Find verified NGOs, community groups, and relief organizations near you
          </p>
        </div>

        {/* Filter */}
        <div className="mb-8">
          <input
            type="text"
            placeholder="Filter by country..."
            className="w-full px-4 py-2 border rounded-lg"
            onChange={(e) => setCountry(e.target.value || 'all')}
          />
        </div>

        {/* Organizations */}
        {loading ? (
          <div className="flex justify-center h-64">
            <p className="text-muted-foreground">Loading organizations...</p>
          </div>
        ) : organizations.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No organizations found</p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {organizations.map((org) => (
              <Card key={org.id} className="p-6 hover:shadow-lg transition">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-lg font-bold">{org.org_name}</h3>
                    <p className="text-xs text-primary font-semibold uppercase">
                      {org.org_type}
                    </p>
                  </div>
                  {org.rating && (
                    <div className="flex gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-4 h-4 ${
                            i < Math.round(org.rating!) ? 'fill-yellow-400' : 'text-gray-300'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <p className="text-sm text-muted-foreground mb-4">{org.mission}</p>

                <div className="space-y-2 text-sm mb-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    {org.city}, {org.country}
                  </div>
                  {org.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4" />
                      {org.phone}
                    </div>
                  )}
                  {org.website && (
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4" />
                      <a href={org.website} className="text-primary hover:underline">
                        Website
                      </a>
                    </div>
                  )}
                </div>

                <Button asChild className="w-full">
                  <Link href={localizedHref(`/organizations/${org.id}`)}>View Services</Link>
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
