'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Users, Search, Loader2, MessageSquare, ShieldCheck, Heart, ArrowRight, Plus } from 'lucide-react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { CommunityPost } from '@/components/community-post'

interface CommunityGroup {
  id: string
  name: string
  description: string
  member_count: number
  category: string
  is_private: boolean
  created_at: string
}

interface Post {
  id: string
  user_id: string
  content: string
  created_at: string
  users: {
    display_name: string
  }
}

export default function CommunityPage() {
  const t = useTranslations('community')
  const [groups, setGroups] = useState<CommunityGroup[]>([])
  const [recentPosts, setRecentPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function fetchCommunityData() {
      try {
        setLoading(true)
        
        // Fetch Groups
        const { data: groupsData, error: groupsError } = await supabase
          .from('community_groups')
          .select('*')
          .eq('active', true)
          .order('member_count', { ascending: false })

        if (groupsError) throw groupsError
        setGroups(groupsData || [])

        // Fetch Recent Posts
        const { data: postsData, error: postsError } = await supabase
          .from('community_posts')
          .select('*, users(display_name)')
          .eq('status', 'approved')
          .order('created_at', { ascending: false })
          .limit(10)

        if (postsError) throw postsError
        setRecentPosts(postsData || [])

      } catch (err) {
        console.error('Failed to fetch community data:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchCommunityData()
  }, [])

  const filteredGroups = groups.filter(g => 
    g.name?.toLowerCase().includes(search.toLowerCase()) || 
    g.description?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold text-foreground flex items-center gap-3">
              <Users className="w-8 h-8 text-primary" />
              Community Hub
            </h1>
            <p className="text-muted-foreground">Safe, moderated spaces for organizing and mutual support.</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm">
              <ShieldCheck className="w-4 h-4 mr-2" />
              Safety Center
            </Button>
            <Button size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Create Group
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-12 max-w-2xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input 
            className="pl-10 h-12 text-lg bg-card border-border shadow-sm focus:ring-primary"
            placeholder="Find groups by name, location, or interest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-muted-foreground">Connecting to the global network...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* Groups Column */}
            <div className="lg:col-span-1 space-y-8">
              <div>
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <Heart className="w-5 h-5 text-primary" />
                  Active Communities
                </h3>
                {filteredGroups.length === 0 ? (
                  <Card className="p-8 text-center border-dashed">
                    <p className="text-muted-foreground text-sm">No communities found. Be the first to start one!</p>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    {filteredGroups.map(group => (
                      <Card key={group.id} className="hover:border-primary transition-colors cursor-pointer group">
                        <CardHeader className="p-4">
                          <div className="flex items-center justify-between mb-1">
                            <Badge variant="outline" className="text-[10px]">{group.category}</Badge>
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Users className="w-3 h-3" />
                              {group.member_count}
                            </div>
                          </div>
                          <CardTitle className="text-base group-hover:text-primary transition-colors">
                            {group.name}
                          </CardTitle>
                          <CardDescription className="text-xs line-clamp-2 mt-1">
                            {group.description}
                          </CardDescription>
                        </CardHeader>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              <Card className="bg-primary/5 border-primary/20">
                <CardHeader>
                  <CardTitle className="text-base">Moderation Policy</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground leading-relaxed">
                  ACCORD communities are zero-tolerance for hate speech and harassment. All groups are monitored by human moderators and intelligent safety systems.
                </CardContent>
              </Card>
            </div>

            {/* Posts Column */}
            <div className="lg:col-span-2 space-y-8">
              <div>
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-secondary" />
                  Global Feed
                </h3>
                {recentPosts.length === 0 ? (
                  <div className="text-center py-20 bg-muted/20 rounded-2xl border-2 border-dashed">
                    <p className="text-muted-foreground">The feed is quiet today. Start a conversation!</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {recentPosts.map(post => (
                      <CommunityPost 
                        key={post.id}
                        id={post.id}
                        author={post.users?.display_name || 'Anonymous User'}
                        content={post.content}
                        originalLanguage={post.language || 'en'}
                        timestamp={new Date(post.created_at).toLocaleDateString()}
                      />
                    ))}
                  </div>
                )}
              </div>
              <Button variant="outline" className="w-full" asChild>
                <Link href="/community/feed">View More Posts <ArrowRight className="ml-2 w-4 h-4" /></Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
