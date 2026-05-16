'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Heart, Search, Filter, Loader2, Users, Target, Calendar } from 'lucide-react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

interface Campaign {
  id: string
  title: string
  description: string
  goal_amount: number
  raised_amount: number
  status: string
  category: string
  image_url?: string
  organization?: {
    name: string
  }
  end_date: string
  created_at: string
}

export default function CampaignsPage() {
  const t = useTranslations('campaigns')
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function fetchCampaigns() {
      try {
        setLoading(true)
        const { data, error } = await supabase
          .from('campaigns')
          .select('*, organization:organizations(name)')
          .neq('status', 'archived')
          .order('created_at', { ascending: false })

        if (error) throw error
        setCampaigns(data || [])
      } catch (err) {
        console.error('Failed to fetch campaigns:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchCampaigns()
  }, [])

  const filteredCampaigns = campaigns.filter(c => 
    c.title?.toLowerCase().includes(search.toLowerCase()) || 
    c.description?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold text-foreground flex items-center gap-3">
              <Heart className="w-8 h-8 text-primary" />
              Active Campaigns
            </h1>
            <p className="text-muted-foreground">Support verified humanitarian efforts across the globe.</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm">
              <Filter className="w-4 h-4 mr-2" />
              Filter
            </Button>
            <Button size="sm">
              <Target className="w-4 h-4 mr-2" />
              Emergency Response
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-12 max-w-2xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input 
            className="pl-10 h-12 text-lg bg-card border-border shadow-sm focus:ring-primary"
            placeholder="Search campaigns by cause, country, or organization..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-muted-foreground">Fetching active campaigns...</p>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="text-center py-32 border-2 border-dashed rounded-2xl">
            <Heart className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-bold">No active campaigns</h3>
            <p className="text-muted-foreground mt-2">All current crises are fully funded or under review. Check back soon.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredCampaigns.map((campaign) => {
              const progress = Math.min(100, (campaign.raised_amount / campaign.goal_amount) * 100)
              
              return (
                <Card key={campaign.id} className="hover:shadow-lg transition-all overflow-hidden flex flex-col group">
                  <div className="aspect-video bg-muted relative overflow-hidden">
                    {campaign.image_url ? (
                      <img 
                        src={campaign.image_url} 
                        alt={campaign.title} 
                        className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Heart className="w-12 h-12 opacity-20" />
                      </div>
                    )}
                    <Badge className="absolute top-4 right-4 bg-background/90 text-foreground backdrop-blur-sm border-none">
                      {campaign.category}
                    </Badge>
                  </div>
                  <CardHeader className="flex-grow">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                      <Users className="w-3 h-3" />
                      {campaign.organization?.name || 'Verified Partner'}
                    </div>
                    <CardTitle className="line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                      {campaign.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-3 mt-2">
                      {campaign.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-0">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm font-medium">
                        <span>${(campaign.raised_amount / 100).toLocaleString()} raised</span>
                        <span className="text-muted-foreground">of ${(campaign.goal_amount / 100).toLocaleString()}</span>
                      </div>
                      <Progress value={progress} className="h-2" />
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Ends: {new Date(campaign.end_date).toLocaleDateString()}
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="border-t bg-muted/30 py-4 flex gap-3">
                    <Button variant="outline" className="flex-1" asChild>
                      <Link href={`/campaigns/${campaign.id}`}>Details</Link>
                    </Button>
                    <Button className="flex-1 shadow-md" asChild>
                      <Link href={`/donate/${campaign.id}`}>Donate Now</Link>
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
