'use client'

import { useState, useEffect } from 'react'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { AlertCircle, ExternalLink } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { AwarenessUpdate, Cause } from '@/lib/types'
import { formatDistanceToNow } from 'date-fns'

export default function AwarenessPage() {
  const [updates, setUpdates] = useState<(AwarenessUpdate & { cause?: Cause })[]>([])
  const [causes, setCauses] = useState<Cause[]>([])
  const [selectedCause, setSelectedCause] = useState<string>('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadUpdates() {
      try {
        // Load causes
        const { data: causesData } = await supabase
          .from('causes')
          .select('*')
          .eq('active', true)

        if (causesData) {
          setCauses(causesData)
        }

        // Load awareness updates
        let query = supabase
          .from('awareness_updates')
          .select('*, cause:causes(*)')
          .eq('verified', true)
          .order('published_at', { ascending: false })

        if (selectedCause) {
          query = query.eq('cause_id', selectedCause)
        }

        const { data: updatesData } = await query

        if (updatesData) {
          setUpdates(updatesData)
        }
      } catch (error) {
        console.error('Failed to load updates:', error)
      } finally {
        setLoading(false)
      }
    }

    loadUpdates()
  }, [selectedCause])

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      {/* Hero */}
      <section className="bg-gradient-to-r from-primary/10 to-accent/10 border-b border-border py-12">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
            Daily Awareness
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Trusted, curated updates on global humanitarian issues from verified sources.
          </p>
        </div>
      </section>

      <div className="flex-1 container mx-auto px-4 py-12">
        {/* Filters */}
        <div className="space-y-3 mb-12">
          <h3 className="font-semibold text-foreground">Filter by Theme</h3>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={selectedCause === '' ? 'default' : 'outline'}
              onClick={() => setSelectedCause('')}
              size="sm"
            >
              All Themes
            </Button>
            {causes.map(cause => (
              <Button
                key={cause.id}
                variant={selectedCause === cause.id ? 'default' : 'outline'}
                onClick={() => setSelectedCause(cause.id)}
                size="sm"
                style={cause.color_hex ? { borderColor: cause.color_hex } : undefined}
              >
                {cause.name}
              </Button>
            ))}
          </div>
        </div>

        {/* Updates List */}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading updates...</p>
          </div>
        ) : updates.length === 0 ? (
          <div className="text-center py-12">
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No updates available for this theme yet.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {updates.map(update => (
              <Card key={update.id} className="hover:border-primary transition-colors">
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="outline">
                          {update.cause?.name || 'General'}
                        </Badge>
                        {update.verified && (
                          <Badge className="bg-accent text-accent-foreground">
                            Verified
                          </Badge>
                        )}
                        {update.featured && (
                          <Badge className="bg-secondary text-secondary-foreground">
                            Featured
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-xl">{update.title}</CardTitle>
                      <CardDescription>
                        {update.source_name && <span>Source: {update.source_name}</span>}
                        {update.published_at && (
                          <span className="ml-4">
                            {formatDistanceToNow(new Date(update.published_at), { addSuffix: true })}
                          </span>
                        )}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {update.summary && (
                    <p className="text-muted-foreground">{update.summary}</p>
                  )}

                  {update.impact_metric && (
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <p className="text-sm">
                        <span className="font-semibold text-foreground">Impact: </span>
                        <span className="text-muted-foreground">{update.impact_metric}</span>
                      </p>
                    </div>
                  )}

                  {update.source_url && (
                    <Button variant="outline" size="sm" asChild>
                      <a href={update.source_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="w-4 h-4 mr-2" />
                        Read Full Story
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </div>
  )
}
