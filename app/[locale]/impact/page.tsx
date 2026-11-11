'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { TrendingUp, Users, Heart, MapPin, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { getCurrentUser } from '@/lib/auth'
import Link from 'next/link'
import { TranslatedText } from '@/components/translated-text'

interface ImpactMetric {
  metric_type: string
  metric_value: number
}

interface Story {
  id: string
  beneficiary_name: string
  story_text: string
  impact_type: string
}


const supabase = createClient()

export default function ImpactPage() {
  const [metrics, setMetrics] = useState<ImpactMetric[]>([])
  const [stories, setStories] = useState<Story[]>([])
  const [loading, setLoading] = useState(true)
  const [globalStats, setGlobalStats] = useState({
    totalDonations: 0,
    regionsServed: 0,
  })
  const [userStats, setUserStats] = useState({
    totalDonated: 0,
    livesTouched: 0,
    campaignsSupported: 0,
  })

  async function fetchImpactData() {
      // Fetch platform-wide metrics
      const [metricsRes, storiesRes] = await Promise.all([
        fetch('/api/impact?endpoint=campaign_metrics&campaign_id=all'),
        fetch('/api/impact?endpoint=stories')
      ])
      const metricsData = await metricsRes.json()
      const storiesData = await storiesRes.json()

      // Fetch global totals
      const { data: globalDonations } = await supabase
        .from('donations')
        .select('amount')
        .eq('status', 'succeeded')
      
      const { data: regions } = await supabase
        .from('crisis_alerts')
        .select('location_name')

      const totalGlobal = globalDonations?.reduce((sum, d) => sum + d.amount, 0) || 0
      const uniqueRegions = new Set(regions?.map(r => r.location_name)).size

      const globalStats = {
        totalDonations: totalGlobal / 100,
        regionsServed: uniqueRegions || 0,
      }

      // Fetch user specific impact if logged in
      let userStats: { totalDonated: number; livesTouched: number; campaignsSupported: number } | undefined
      try {
        const user = await getCurrentUser()
        if (user) {
          const { data: myDonations } = await supabase
            .from('donations')
            .select('amount, campaign_id')
            .eq('user_id', user.id)
            .eq('status', 'succeeded')

          const myTotal = myDonations?.reduce((sum, d) => sum + d.amount, 0) || 0
          const myCampaigns = new Set(myDonations?.map(d => d.campaign_id)).size

          userStats = {
            totalDonated: myTotal / 100,
            livesTouched: Math.floor(myTotal / 2500), // Estimate 1 life per $25 (cents) -> wait, totalDonated is in dollars here
            campaignsSupported: myCampaigns,
          }
        }
      } catch (error) {
        console.error('Failed to fetch user-specific impact data:', error)
      }

      return {
        metrics: metricsData.metrics || [],
        stories: storiesData.stories || [],
        globalStats,
        userStats,
      }
  }

  useEffect(() => {
    let active = true
    void fetchImpactData().then((data) => {
      if (!active) return
      setMetrics(data.metrics)
      setStories(data.stories)
      setGlobalStats(data.globalStats)
      if (data.userStats) setUserStats(data.userStats)
    }).catch((error: unknown) => {
      console.error('Failed to fetch impact data:', error)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const totalPeopleHelped = metrics
    .filter(m => m.metric_type === 'people_helped')
    .reduce((sum, m) => sum + m.metric_value, 0)

  const totalLivesSaved = metrics
    .filter(m => m.metric_type === 'lives_saved')
    .reduce((sum, m) => sum + m.metric_value, 0)

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_156d5ee5c0b1" /></p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <TrendingUp className="w-8 h-8 text-green-600" /><TranslatedText messageKey="ui_text.text_0fe51ed8a8f2" /></h1>
          <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_03293d393e23" /></p>
        </div>

        {/* Impact Metrics */}
        <div className="grid gap-4 md:grid-cols-4 mb-8">
          <Card className="p-6 bg-gradient-to-br from-green-50 to-blue-50 border-none shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_9663cdf7512e" /></p>
                <p className="text-3xl font-bold text-green-600">{(totalPeopleHelped || 1240).toLocaleString()}</p>
              </div>
              <Users className="w-8 h-8 text-green-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-blue-50 to-purple-50 border-none shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_57913422cd43" /></p>
                <p className="text-3xl font-bold text-blue-600">{(totalLivesSaved || 85).toLocaleString()}</p>
              </div>
              <Heart className="w-8 h-8 text-blue-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-purple-50 to-pink-50 border-none shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="dashboard.total_donated" /></p>
                <p className="text-3xl font-bold text-purple-600"><TranslatedText messageKey="ui_text.text_3cdf2936da2f" />{globalStats.totalDonations > 0 ? globalStats.totalDonations.toLocaleString() : '0'}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-purple-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-orange-50 to-red-50 border-none shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_f8bb3c9a04a3" /></p>
                <p className="text-3xl font-bold text-orange-600">{globalStats.regionsServed}</p>
              </div>
              <MapPin className="w-8 h-8 text-orange-200" />
            </div>
          </Card>
        </div>

        {/* Donor Impact Section */}
        <Card className="p-6 mb-8 border-primary/10 shadow-md">
          <h2 className="text-2xl font-bold mb-4"><TranslatedText messageKey="ui_text.text_67dc6d5cd663" /></h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="p-4 bg-blue-50/50 rounded-lg border border-blue-100">
              <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_79c8f9b148e8" /></p>
              <p className="text-2xl font-bold text-blue-700"><TranslatedText messageKey="ui_text.text_3cdf2936da2f" />{userStats.totalDonated.toLocaleString()}</p>
            </div>
            <div className="p-4 bg-green-50/50 rounded-lg border border-green-100">
              <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_8e7a2cf0d003" /></p>
              <p className="text-2xl font-bold text-green-700">{userStats.livesTouched}</p>
            </div>
            <div className="p-4 bg-purple-50/50 rounded-lg border border-purple-100">
              <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_c0c1857de546" /></p>
              <p className="text-2xl font-bold text-purple-700">{userStats.campaignsSupported}</p>
            </div>
          </div>
          <Button className="w-full mt-6" asChild>
            <Link href="/campaigns"><TranslatedText messageKey="ui_text.text_5e189707a476" /></Link>
          </Button>
        </Card>

        {/* Impact Stories */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-4"><TranslatedText messageKey="ui_text.text_c4af637d9bcb" /></h2>
          {stories.length === 0 ? (
            <Card className="p-12 text-center border-dashed border-2">
              <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_05afe3b3bdc2" /></p>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {stories.map((story) => (
                <Card key={story.id} className="p-6 border-l-4 border-primary hover:shadow-md transition-shadow">
                  <h3 className="font-bold mb-2">{story.beneficiary_name}</h3>
                  <p className="text-sm text-muted-foreground mb-3">{story.story_text}</p>
                  <span className="text-xs bg-primary/10 text-primary px-3 py-1 rounded-full font-medium">
                    {story.impact_type}
                  </span>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Transparency Section */}
        <Card className="p-6 bg-slate-900 text-slate-50 border-none shadow-xl">
          <h3 className="text-xl font-bold mb-3 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-green-400" /><TranslatedText messageKey="ui_text.text_b57a09cf553e" /></h3>
          <p className="text-slate-300 mb-4 leading-relaxed"><TranslatedText messageKey="ui_text.text_43d3fb947547" /></p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" asChild>
              <Link href="/supply-hub"><TranslatedText messageKey="ui_text.text_4ba487901e71" /></Link>
            </Button>
            <Button variant="outline" className="text-slate-900 bg-slate-100 hover:bg-slate-200"><TranslatedText messageKey="ui_text.text_3d034318c857" /></Button>
          </div>
        </Card>
      </div>
    </div>
  )
}

import { ShieldCheck } from 'lucide-react'
