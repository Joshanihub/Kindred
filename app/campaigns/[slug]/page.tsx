'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Heart, Share2, MapPin, Calendar, Users, ArrowLeft, TrendingUp } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Campaign, Cause } from '@/lib/types'

export default function CampaignDetailPage() {
  const params = useParams()
  const slug = params.slug as string
  const [campaign, setCampaign] = useState<Campaign & { cause?: Cause } | null>(null)
  const [donations, setDonations] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [donating, setDonating] = useState(false)

  useEffect(() => {
    async function loadCampaign() {
      try {
        const { data: campaignData } = await supabase
          .from('campaigns')
          .select('*, cause:causes(*)')
          .eq('slug', slug)
          .single()

        if (campaignData) {
          setCampaign(campaignData)

          const { data: donationsData } = await supabase
            .from('donations')
            .select('*')
            .eq('campaign_id', campaignData.id)
            .order('created_at', { ascending: false })
            .limit(10)

          if (donationsData) {
            setDonations(donationsData)
          }
        }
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
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">Loading campaign...</p>
        </div>
        <Footer />
      </div>
    )
  }

  if (!campaign) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">Campaign not found</p>
            <Button asChild>
              <Link href="/campaigns">Back to Campaigns</Link>
            </Button>
          </div>
        </div>
        <Footer />
      </div>
    )
  }

  const progress = campaign.goal_amount
    ? Math.round((campaign.raised_amount / campaign.goal_amount) * 100)
    : 0

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <div className="flex-1 container mx-auto px-4 py-12">
        <Button variant="ghost" asChild className="mb-8">
          <Link href="/campaigns">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Campaigns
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
              <h3 className="text-2xl font-bold text-foreground">Recent Support</h3>
              {donations.length === 0 ? (
                <Card>
                  <CardContent className="pt-6">
                    <p className="text-center text-muted-foreground">No donations yet. Be the first to support this campaign!</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {donations.map(donation => (
                    <Card key={donation.id}>
                      <CardContent className="pt-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-foreground">
                              ${(donation.amount / 100).toLocaleString()}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {donation.donor_name ? `From ${donation.donor_name}` : 'Anonymous'}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {new Date(donation.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle>Campaign Goal</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {campaign.goal_amount && (
                  <>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-foreground">Raised</span>
                        <span className="text-sm font-bold text-secondary">
                          ${(campaign.raised_amount / 100).toLocaleString()}
                        </span>
                      </div>
                      <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-secondary transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{progress}%</span>
                        <span>${(campaign.goal_amount / 100).toLocaleString()} goal</span>
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-border">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Users className="w-4 h-4" />
                        <span>{donations.length} supporters</span>
                      </div>
                      {campaign.end_date && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="w-4 h-4" />
                          <span>Ends {new Date(campaign.end_date).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  </>
                )}

                <Button className="w-full" size="lg" asChild>
                  <Link href={`/donate/${campaign.id}`}>
                    <Heart className="w-4 h-4 mr-2" />
                    Donate Now
                  </Link>
                </Button>
              </CardContent>
            </Card>

            {campaign.organization && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">About This Campaign</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Organized by: <span className="font-semibold text-foreground">{campaign.organization}</span>
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  )
}
