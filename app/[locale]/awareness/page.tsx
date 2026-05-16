'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AlertCircle, Globe, Search, Filter, Share2, ArrowUpRight, Loader2, MapPin } from 'lucide-react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

interface AwarenessUpdate {
  id: string
  title: string
  content: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  location: string
  category: string
  source: string
  timestamp: string
  impact_count?: number
  created_at: string
}

export default function AwarenessPage() {
  const t = useTranslations('awareness')
  const [updates, setUpdates] = useState<AwarenessUpdate[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function fetchUpdates() {
      try {
        setLoading(true)
        const { data, error } = await supabase
          .from('awareness_updates')
          .select('*')
          .eq('verified', true)
          .order('created_at', { ascending: false })

        if (error) throw error
        setUpdates(data || [])
      } catch (err) {
        console.error('Failed to fetch awareness updates:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchUpdates()
  }, [])

  const filteredUpdates = updates.filter(u => 
    u.title?.toLowerCase().includes(search.toLowerCase()) || 
    u.location?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold text-foreground flex items-center gap-3">
              <Globe className="w-8 h-8 text-primary" />
              Daily Awareness Hub
            </h1>
            <p className="text-muted-foreground">High-integrity humanitarian feed curated from verified sources.</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm">
              <Filter className="w-4 h-4 mr-2" />
              Filter
            </Button>
            <Button size="sm">
              <Share2 className="w-4 h-4 mr-2" />
              Spread Awareness
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-12 max-w-2xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input 
            className="pl-10 h-12 text-lg bg-card border-border shadow-sm focus:ring-primary"
            placeholder="Search by location, crisis type, or keywords..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-muted-foreground">Synchronizing with global data streams...</p>
          </div>
        ) : filteredUpdates.length === 0 ? (
          <div className="text-center py-32 border-2 border-dashed rounded-2xl">
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-bold">No updates found</h3>
            <p className="text-muted-foreground mt-2">Check back later for verified humanitarian updates.</p>
            <Button variant="link" className="mt-4" onClick={() => setSearch('')}>Clear Search</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              {filteredUpdates.map((update) => (
                <Card key={update.id} className="hover:shadow-md transition-shadow overflow-hidden group">
                  <div className={`h-1.5 w-full ${
                    update.severity === 'critical' ? 'bg-red-500' :
                    update.severity === 'high' ? 'bg-orange-500' :
                    update.severity === 'medium' ? 'bg-yellow-500' : 'bg-blue-500'
                  }`} />
                  <CardHeader>
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline" className="capitalize">{update.category}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(update.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <CardTitle className="text-2xl group-hover:text-primary transition-colors cursor-pointer">
                      {update.title}
                    </CardTitle>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {update.location}
                      </div>
                      <div className="flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Source: {update.source}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <p className="text-muted-foreground leading-relaxed">
                      {update.content}
                    </p>
                    <div className="flex items-center justify-between pt-4 border-t border-border/50">
                      <div className="text-sm font-medium text-foreground">
                        Estimated Impact: <span className="text-primary">{update.impact_count?.toLocaleString() || 0}+ people</span>
                      </div>
                      <div className="flex gap-3">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/awareness/${update.id}`}>Full Analysis</Link>
                        </Button>
                        <Button size="sm" asChild>
                          <Link href="/campaigns">Take Action <ArrowUpRight className="ml-2 w-4 h-4" /></Link>
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Sidebar */}
            <div className="space-y-8">
              <Card className="bg-primary/5 border-primary/20">
                <CardHeader>
                  <CardTitle className="text-lg">Live Map View</CardTitle>
                  <CardDescription>Visualizing global conflict and climate events.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="aspect-video rounded-lg bg-muted flex items-center justify-center border border-border/50">
                    <span className="text-xs text-muted-foreground">Interactive Map Module</span>
                  </div>
                  <Button className="w-full" variant="outline" asChild>
                    <Link href="/maps">Open Full Map</Link>
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Crisis Alerts</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">Subscribe to receive real-time alerts for your region.</p>
                  <Button className="w-full" variant="secondary">Subscribe to Alerts</Button>
                </CardContent>
              </Card>

              <Card className="bg-accent/5 border-accent/20">
                <CardHeader>
                  <CardTitle className="text-lg">Submit an Update</CardTitle>
                  <CardDescription>Are you on the ground? Help us provide accurate data.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="outline" className="w-full border-accent/50 text-accent hover:bg-accent/10">
                    Verification Portal
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
