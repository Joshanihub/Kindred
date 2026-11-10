'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Heart, Share2, Calendar, Users, ArrowLeft } from 'lucide-react'
import type { Campaign, Cause } from '@/lib/types'

type CampaignView = Campaign & {
  cause: Cause | null
  donation_count: number
}

export default function CampaignDetailPage() {
  const t = useTranslations('campaigns')
  const common = useTranslations('common')
  const params = useParams()
  const slug = params.slug as string
  const [campaign, setCampaign] = useState<CampaignView | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadCampaign() {
      try {
        const response = await fetch(`/api/campaigns?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' })
        if (!response.ok) throw new Error('Failed to load campaign')
        setCampaign(await response.json() as CampaignView)
      } catch (error) {
        console.error('Failed to load campaign:', error)
      } finally {
        setLoading(false)
      }
    }

    loadCampaign()
  }, [slug])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">{common('loading')}</p>
        </div>
      </div>
    )
  }

  if (!campaign) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">{common('error')}</p>
            <Button asChild>
              <Link href="/campaigns">{t('title')}</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const progress = campaign.goal_amount
    ? Math.round((campaign.raised_amount / campaign.goal_amount) * 100)
    : 0

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-12">
        <Button variant="ghost" asChild className="mb-8">
          <Link href="/campaigns">
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('title')}
          </Link>
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {campaign.image_url && (
              <div className="w-full h-96 rounded-lg overflow-hidden bg-muted">
                <img
                  src={campaign.image_url}
                  alt={campaign.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-4xl font-bold text-foreground mb-2">{campaign.title}</h1>
                  {campaign.cause && (
                    <Badge variant="outline" className="mb-4">
                      {campaign.cause.name}
                    </Badge>
                  )}
                </div>
                <Button variant="outline" size="icon">
                  <Share2 className="w-4 h-4" />
                </Button>
              </div>

              <p className="text-lg text-muted-foreground">{campaign.description}</p>

              {campaign.long_description && (
                <div className="prose prose-invert max-w-none">
                  <p className="text-muted-foreground whitespace-pre-line">{campaign.long_description}</p>
                </div>
              )}
            </div>

            {/* Recent Donations */}
            <div className="space-y-4">
              <h3 className="text-2xl font-bold text-foreground">{t('donors')}</h3>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-center text-muted-foreground">
                    {campaign.donation_count} {t('donors')}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle>{t('goal')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {campaign.goal_amount && (
                  <>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-foreground">{t('raised')}</span>
                        <span className="text-sm font-bold text-secondary">
                          {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(campaign.raised_amount / 100)}
                        </span>
                      </div>
                      <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-secondary transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 }).format(progress / 100)}</span>
                        <span>{new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(campaign.goal_amount / 100)} {t('goal')}</span>
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-border">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Users className="w-4 h-4" />
                        <span>{campaign.donation_count} {t('donors')}</span>
                      </div>
                      {campaign.end_date && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="w-4 h-4" />
                          <span>{t('ends')} {new Date(campaign.end_date).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  </>
                )}

                <Button className="w-full" size="lg" asChild>
                  <Link href={`/donate/${campaign.id}`}>
                    <Heart className="w-4 h-4 mr-2" />
                    {t('donate_now')}
                  </Link>
                </Button>
              </CardContent>
            </Card>

            {campaign.organization && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">{common('about')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{campaign.organization}</span>
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
