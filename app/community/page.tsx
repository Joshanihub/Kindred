'use client'

import { useState, useEffect } from 'react'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Users, MapPin, Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { CommunityGroup } from '@/lib/types'

export default function CommunityPage() {
  const [groups, setGroups] = useState<CommunityGroup[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadGroups() {
      try {
        const { data: groupsData } = await supabase
          .from('community_groups')
          .select('*')
          .eq('active', true)
          .order('member_count', { ascending: false })

        if (groupsData) {
          setGroups(groupsData)
        }
      } catch (error) {
        console.error('Failed to load groups:', error)
      } finally {
        setLoading(false)
      }
    }

    loadGroups()
  }, [])

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      {/* Hero */}
      <section className="bg-gradient-to-r from-accent/10 to-secondary/10 border-b border-border py-12">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
            Local Communities
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Join safe, moderated spaces. Organize locally. Make a real difference together.
          </p>
        </div>
      </section>

      <div className="flex-1 container mx-auto px-4 py-12">
        {/* Featured CTA */}
        <Card className="mb-12 bg-gradient-to-r from-accent/5 to-secondary/5 border-accent/20">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <h3 className="text-xl font-bold text-foreground mb-2">Can&apos;t find your group?</h3>
                <p className="text-muted-foreground">Start a new community or local organizing group.</p>
              </div>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Create Group
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Groups Grid */}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading communities...</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">No communities found yet.</p>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Be the First
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {groups.map(group => (
              <Card key={group.id} className="hover:border-accent transition-colors cursor-pointer">
                <CardHeader>
                  <CardTitle className="text-lg">{group.name}</CardTitle>
                  <CardDescription>{group.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="w-4 h-4" />
                    <span>{group.location || 'Location not specified'}</span>
                  </div>

                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Users className="w-4 h-4" />
                    <span>{group.member_count} members</span>
                  </div>

                  <Button className="w-full" variant="outline">
                    View Community
                  </Button>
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
