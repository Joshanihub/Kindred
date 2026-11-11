'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MapPin, Phone, Globe, Star } from 'lucide-react'
import { TranslatedText } from '@/components/translated-text'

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
  const params = useParams()
  const locale = typeof params.locale === 'string' ? params.locale : 'en'
  const localizedHref = (path: string) => (locale === 'en' ? path : `/${locale}${path}`)
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)
  const [country, setCountry] = useState<string>('all')

  const fetchOrganizations = useCallback(async () => {
    try {
      const query = country !== 'all' ? `?country=${country}` : ''
      const response = await fetch(`/api/organizations${query}`)
      const data = await response.json()
      return data.organizations || []
    } catch (error) {
      console.error('Failed to fetch organizations:', error)
      return []
    }
  }, [country])

  useEffect(() => {
    let active = true
    void fetchOrganizations().then((data) => {
      if (active) setOrganizations(data)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
    }
  }, [fetchOrganizations])

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2"><TranslatedText messageKey="ui_text.text_0c7ff807cae2" /></h1>
          <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_92a700fb0779" /></p>
        </div>

        {/* Filter */}
        <div className="mb-8">
          <input
            type="text"
            placeholder="Filter by country..."
            className="w-full px-4 py-2 border rounded-lg"
            onChange={(e) => {
              setLoading(true)
              setCountry(e.target.value || 'all')
            }}
          />
        </div>

        {/* Organizations */}
        {loading ? (
          <div className="flex justify-center h-64">
            <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_498bb9f4af5e" /></p>
          </div>
        ) : organizations.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_d94fae5a2d15" /></p>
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
                    {org.city}<TranslatedText messageKey="ui_text.text_d3bc9a378daa" />{org.country}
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
                      <a href={org.website} className="text-primary hover:underline"><TranslatedText messageKey="ui_text.text_2e8a57cc5c47" /></a>
                    </div>
                  )}
                </div>

                <Button asChild className="w-full">
                  <Link href={localizedHref(`/organizations/${org.id}`)}><TranslatedText messageKey="ui_text.text_5d5b3e81fcb8" /></Link>
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
