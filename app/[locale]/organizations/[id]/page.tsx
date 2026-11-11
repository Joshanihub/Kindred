'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, MapPin, Globe, Phone, Mail, Users, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { TranslatedText } from '@/components/translated-text'


const supabase = createClient()

type OrganizationRecord = {
  org_name: string | null
  name: string | null
  verified: boolean | null
  verification_status: string | null
  org_type: string | null
  type: string | null
  mission: string | null
  description: string | null
  long_description: string | null
  location: string | null
  city: string | null
  country: string | null
  phone: string | null
  email: string | null
  website: string | null
  staff_count: number | null
}

type OrganizationService = {
  id: string
  service_name: string
  description: string | null
  service_category: string | null
  availability: string | null
  hours: string | null
}

export default function OrganizationDetailPage() {
  const params = useParams()
  const id = params.id as string
  const locale = typeof params.locale === 'string' ? params.locale : 'en'
  const organizationsHref = locale === 'en' ? '/organizations' : `/${locale}/organizations`
  const [org, setOrg] = useState<OrganizationRecord | null>(null)
  const [services, setServices] = useState<OrganizationService[]>([])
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
          <p className="text-muted-foreground"><TranslatedText messageKey="common.loading" /></p>
        </div>
      </div>
    )
  }

  if (!org) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_353e7ffcdf5a" /></p>
            <Button asChild>
              <Link href={organizationsHref}><TranslatedText messageKey="ui_text.text_fa9760fc7329" /></Link>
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
            <ArrowLeft className="w-4 h-4 mr-2" /><TranslatedText messageKey="ui_text.text_fa9760fc7329" /></Link>
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main */}
          <div className="lg:col-span-2 space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold text-foreground">{org.org_name || org.name}</h1>
              <div className="flex flex-wrap gap-2">
                {(org.verified || org.verification_status === 'verified') && (
                  <Badge className="bg-green-500/10 text-green-600">
                    <CheckCircle2 className="w-3 h-3 mr-1" /><TranslatedText messageKey="admin.verified" /></Badge>
                )}
                {(org.org_type || org.type) && (
                  <Badge variant="outline">{org.org_type || org.type}</Badge>
                )}
              </div>
              <p className="text-lg text-muted-foreground">{org.mission || org.description}</p>
            </div>

            {services.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-foreground"><TranslatedText messageKey="ui_text.text_5e832018adee" /></h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {services.map(service => (
                    <Card key={service.id}>
                      <CardHeader>
                        <CardTitle className="text-lg">{service.service_name}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <p className="text-sm text-muted-foreground">{service.description || service.service_category}</p>
                        {(service.availability || service.hours) && (
                          <p className="text-xs text-muted-foreground"><TranslatedText messageKey="ui_text.text_5e3068a84cc9" />{service.availability || service.hours}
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
                  <CardTitle><TranslatedText messageKey="about.mission_badge" /></CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground whitespace-pre-line">{org.mission}</p>
                </CardContent>
              </Card>
            )}

            {org.long_description && (
              <Card>
                <CardHeader>
                  <CardTitle><TranslatedText messageKey="ui_text.text_c887b9d3b390" /></CardTitle>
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
                <CardTitle><TranslatedText messageKey="ui_text.text_a34b69fc46e7" /></CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {(org.location || org.city || org.country) && (
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground text-sm"><TranslatedText messageKey="common.location" /></p>
                      <p className="text-muted-foreground text-sm">{org.location || [org.city, org.country].filter(Boolean).join(', ')}</p>
                    </div>
                  </div>
                )}

                {org.phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground text-sm"><TranslatedText messageKey="ui_text.text_77064d526523" /></p>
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
                      <p className="font-semibold text-foreground text-sm"><TranslatedText messageKey="auth.email" /></p>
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
                      <p className="font-semibold text-foreground text-sm"><TranslatedText messageKey="ui_text.text_2e8a57cc5c47" /></p>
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
                  <CardTitle className="text-sm"><TranslatedText messageKey="ui_text.text_2d84eaee0c44" /></CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Users className="w-4 h-4" />
                    <span>{org.staff_count}<TranslatedText messageKey="ui_text.text_8cbc80fe9c6d" /></span>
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
