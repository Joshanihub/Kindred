'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, MapPin, Globe, Phone, Mail, Users, FileText, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'


const supabase = createClient()

export default function OrganizationDetailPage() {
  const params = useParams()
  const id = params.id as string
  const locale = typeof params.locale === 'string' ? params.locale : 'en'
  const organizationsHref = locale === 'en' ? '/organizations' : `/${locale}/organizations`
  const [org, setOrg] = useState<any | null>(null)
  const [services, setServices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadOrganization() {
      try {
        const { data: orgData } = await supabase
          .from('organizations')
          .select('*')
          .eq('id', id)
          .single()

        if (orgData) {
          setOrg(orgData)

          const { data: servicesData } = await supabase
            .from('org_services')
            .select('*')
            .eq('org_id', id)

          if (servicesData) {
            setServices(servicesData)
          }
        }
      } catch (error) {
        console.error('Failed to load organization:', error)
      } finally {
        setLoading(false)
      }
    }

    loadOrganization()
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!org) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">Organization not found</p>
            <Button asChild>
              <Link href={organizationsHref}>Back to Organizations</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-12">
        <Button variant="ghost" asChild className="mb-8">
          <Link href={organizationsHref}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Organizations
          </Link>
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main */}
          <div className="lg:col-span-2 space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold text-foreground">{org.org_name || org.name}</h1>
              <div className="flex flex-wrap gap-2">
                {(org.verified || org.verification_status === 'verified') && (
                  <Badge className="bg-green-500/10 text-green-600">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    Verified
                  </Badge>
                )}
                {(org.org_type || org.type) && (
                  <Badge variant="outline">{org.org_type || org.type}</Badge>
                )}
              </div>
              <p className="text-lg text-muted-foreground">{org.mission || org.description}</p>
            </div>

            {services.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-foreground">Services Provided</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {services.map(service => (
                    <Card key={service.id}>
                      <CardHeader>
                        <CardTitle className="text-lg">{service.service_name}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <p className="text-sm text-muted-foreground">{service.description || service.service_category}</p>
                        {(service.availability || service.hours) && (
                          <p className="text-xs text-muted-foreground">
                            Hours: {service.availability || service.hours}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {org.mission && (
              <Card>
                <CardHeader>
                  <CardTitle>Our Mission</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground whitespace-pre-line">{org.mission}</p>
                </CardContent>
              </Card>
            )}

            {org.long_description && (
              <Card>
                <CardHeader>
                  <CardTitle>About Us</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground whitespace-pre-line">{org.long_description}</p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle>Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {(org.location || org.city || org.country) && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground text-sm">Location</p>
                      <p className="text-muted-foreground text-sm">{org.location || [org.city, org.country].filter(Boolean).join(', ')}</p>
                    </div>
                  </div>
                )}

                {org.phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground text-sm">Phone</p>
                      <a href={`tel:${org.phone}`} className="text-primary hover:underline text-sm">
                        {org.phone}
                      </a>
                    </div>
                  </div>
                )}

                {org.email && (
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground text-sm">Email</p>
                      <a href={`mailto:${org.email}`} className="text-primary hover:underline text-sm">
                        {org.email}
                      </a>
                    </div>
                  </div>
                )}

                {org.website && (
                  <div className="flex items-start gap-3">
                    <Globe className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground text-sm">Website</p>
                      <a href={org.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-sm break-all">
                        {org.website}
                      </a>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {org.staff_count && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Organization Size</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Users className="w-4 h-4" />
                    <span>{org.staff_count} staff members</span>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
