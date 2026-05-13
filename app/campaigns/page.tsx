'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Heart, Search, TrendingUp } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Campaign, Cause } from '@/lib/types'

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<(Campaign & { cause?: Cause })[]>([])
  const [causes, setCauses] = useState<Cause[]>([])
  const [selectedCause, setSelectedCause] = useState<string>('')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadCampaigns() {
      try {
        // Load causes
        const { data: causesData } = await supabase
          .from('causes')
          .select('*')
          .eq('active', true)

        if (causesData) {
          setCauses(causesData)
        }

        // Load campaigns
        let query = supabase
          .from('campaigns')
          .select('*, cause:causes(*)')
          .eq('status', 'active')
          .order('featured', { ascending: false })
          .order('created_at', { ascending: false })

        if (selectedCause) {
          query = query.eq('cause_id', selectedCause)
        }

        const { data: campaignsData } = await query

        if (campaignsData) {
          setCampaigns(campaignsData)
        }
      } catch (error) {
        console.error('Failed to load campaigns:', error)
      } finally {
        setLoading(false)
      }
    }

    loadCampaigns()
  }, [selectedCause])

  const filteredCampaigns = campaigns.filter(c =>
    c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.description?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      {/* Hero */}
      <section className="bg-gradient-to-r from-primary/10 to-secondary/10 border-b border-border py-12">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
            Support the Causes That Matter
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Every donation goes directly to verified campaigns. Track your impact in real time.
          </p>
        </div>
      </section>

      <div className="flex-1 container mx-auto px-4 py-12">
        {/* Filters */}
        <div className="space-y-6 mb-12">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-3 w-5 h-5 text-muted-foreground" />
            <Input
              placeholder="Search campaigns..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Cause Filter */}
          <div className="space-y-3">
            <h3 className="font-semibold text-foreground">Filter by Cause</h3>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={selectedCause === '' ? 'default' : 'outline'}
                onClick={() => setSelectedCause('')}
                size="sm"
              >
                All Causes
              </Button>
              {causes.map(cause => (
                <Button
                  key={cause.id}
                  variant={selectedCause === cause.id ? 'default' : 'outline'}
                  onClick={() => setSelectedCause(cause.id)}
                  size="sm"
                >
                  {cause.name}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Campaigns Grid */}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading campaigns...</p>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">No campaigns found matching your filters.</p>
            <Button variant="outline" onClick={() => { setSearchTerm(''); setSelectedCause(''); }}>
              Clear Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCampaigns.map(campaign => {
              const progress = campaign.goal_amount
                ? Math.round((campaign.raised_amount / campaign.goal_amount) * 100)
                : 0

              return (
                <Link key={campaign.id} href={`/campaigns/${campaign.slug}`}>
                  <Card className="h-full hover:border-primary transition-colors cursor-pointer">
                    {campaign.image_url && (
                      <div className="w-full h-48 bg-muted overflow-hidden rounded-t-lg">
                        <img
                          src={campaign.image_url}
                          alt={campaign.title}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    )}
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <Badge variant="outline">
                          {campaign.cause?.name || 'General'}
                        </Badge>
                        {campaign.featured && (
                          <Badge className="bg-secondary text-secondary-foreground">
                            <TrendingUp className="w-3 h-3 mr-1" />
                            Featured
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="line-clamp-2">{campaign.title}</CardTitle>
                      <CardDescription className="line-clamp-2">
                        {campaign.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {campaign.goal_amount && (
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Progress</span>
                            <span className="font-semibold text-foreground">{progress}%</span>
                          </div>
                          <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-secondary transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>${(campaign.raised_amount / 100).toLocaleString()}</span>
                            <span>${(campaign.goal_amount / 100).toLocaleString()}</span>
                          </div>
                        </div>
                      )}

                      <Button className="w-full" size="sm">
                        <Heart className="w-4 h-4 mr-2" />
                        Donate Now
                      </Button>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      <Footer />
    </div>
  )
}
