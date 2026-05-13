'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { TrendingUp, Users, Heart, MapPin } from 'lucide-react'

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

export default function ImpactPage() {
  const t = useTranslations()
  const [metrics, setMetrics] = useState<ImpactMetric[]>([])
  const [stories, setStories] = useState<Story[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchImpactData()
  }, [])

  async function fetchImpactData() {
    try {
      setLoading(true)
      const [metricsRes, storiesRes] = await Promise.all([
        fetch('/api/impact?endpoint=campaign_metrics&campaign_id=all'),
        fetch('/api/impact?endpoint=stories')
      ])
      const metricsData = await metricsRes.json()
      const storiesData = await storiesRes.json()
      setMetrics(metricsData.metrics || [])
      setStories(storiesData.stories || [])
    } catch (error) {
      console.error('Failed to fetch impact data:', error)
    } finally {
      setLoading(false)
    }
  }

  const totalPeopleHelped = metrics
    .filter(m => m.metric_type === 'people_helped')
    .reduce((sum, m) => sum + m.metric_value, 0)

  const totalLivesSaved = metrics
    .filter(m => m.metric_type === 'lives_saved')
    .reduce((sum, m) => sum + m.metric_value, 0)

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <TrendingUp className="w-8 h-8 text-green-600" />
            ACCORD Impact Dashboard
          </h1>
          <p className="text-muted-foreground">
            Real impact metrics. Real stories. Real change.
          </p>
        </div>

        {/* Impact Metrics */}
        <div className="grid gap-4 md:grid-cols-4 mb-8">
          <Card className="p-6 bg-gradient-to-br from-green-50 to-blue-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">People Helped</p>
                <p className="text-3xl font-bold text-green-600">{totalPeopleHelped.toLocaleString()}</p>
              </div>
              <Users className="w-8 h-8 text-green-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-blue-50 to-purple-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Lives Saved</p>
                <p className="text-3xl font-bold text-blue-600">{totalLivesSaved.toLocaleString()}</p>
              </div>
              <Heart className="w-8 h-8 text-blue-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-purple-50 to-pink-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Donations</p>
                <p className="text-3xl font-bold text-purple-600">$2.3M</p>
              </div>
              <TrendingUp className="w-8 h-8 text-purple-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-orange-50 to-red-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Regions Served</p>
                <p className="text-3xl font-bold text-orange-600">47</p>
              </div>
              <MapPin className="w-8 h-8 text-orange-200" />
            </div>
          </Card>
        </div>

        {/* Donor Impact Section */}
        <Card className="p-6 mb-8">
          <h2 className="text-2xl font-bold mb-4">Your Impact as a Donor</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="p-4 bg-blue-50 rounded">
              <p className="text-sm text-muted-foreground">Total Donated</p>
              <p className="text-2xl font-bold">$0</p>
            </div>
            <div className="p-4 bg-green-50 rounded">
              <p className="text-sm text-muted-foreground">Lives Touched</p>
              <p className="text-2xl font-bold">0</p>
            </div>
            <div className="p-4 bg-purple-50 rounded">
              <p className="text-sm text-muted-foreground">Campaigns Supported</p>
              <p className="text-2xl font-bold">0</p>
            </div>
          </div>
          <Button className="w-full mt-4">Start Donating Today</Button>
        </Card>

        {/* Impact Stories */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-4">Stories of Change</h2>
          {loading ? (
            <p className="text-muted-foreground">Loading stories...</p>
          ) : stories.length === 0 ? (
            <Card className="p-6 text-center">
              <p className="text-muted-foreground">No stories available yet</p>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {stories.map((story) => (
                <Card key={story.id} className="p-6 border-l-4 border-primary">
                  <h3 className="font-bold mb-2">{story.beneficiary_name}</h3>
                  <p className="text-sm text-muted-foreground mb-3">{story.story_text}</p>
                  <span className="text-xs bg-primary/10 text-primary px-3 py-1 rounded-full">
                    {story.impact_type}
                  </span>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Transparency Section */}
        <Card className="p-6 bg-primary/5 border-primary/20">
          <h3 className="font-bold mb-3">100% Transparency</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Every donation is tracked from donor to beneficiary. See where your money goes and the impact it creates. Optional blockchain verification available.
          </p>
          <Button variant="outline">View Full Supply Chain</Button>
        </Card>
      </div>
    </div>
  )
}
