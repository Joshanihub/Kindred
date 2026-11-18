'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Users, Search, Loader2, MessageSquare, ShieldCheck, Heart, ArrowRight, Plus } from 'lucide-react'
import { Link } from '@/lib/navigation'
import { z } from 'zod'

interface CommunityGroup {
  id: string
  name: string
  description: string | null
  member_count: number
  created_at: string
}

interface Post {
  id: string
  user_id: string | null
  content: string
  created_at: string
  language?: string
  users: { display_name: string | null } | null
}

const groupSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  member_count: z.number(),
  created_at: z.string(),
})

const postSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid().nullable(),
  content: z.string(),
  created_at: z.string(),
  language: z.string().optional(),
  users: z.object({ display_name: z.string().nullable() }).nullable(),
})

export default function CommunityPage() {
  const t = useTranslations('community')
  const [groups, setGroups] = useState<CommunityGroup[]>([])
  const [recentPosts, setRecentPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function fetchCommunityData() {
      try {
        setLoading(true)
        
        const [groupsResponse, postsResponse] = await Promise.all([
          fetch('/api/community', { cache: 'no-store', credentials: 'same-origin' }),
          fetch('/api/community?view=posts', { cache: 'no-store', credentials: 'same-origin' }),
        ])
        if (!groupsResponse.ok || !postsResponse.ok) {
          throw new Error('Failed to load community data.')
        }

        setGroups(z.array(groupSchema).parse(await groupsResponse.json()))
        const postPayload = z.object({ posts: z.array(postSchema) }).parse(await postsResponse.json())
        setRecentPosts(postPayload.posts)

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
              {t('title')}
            </h1>
            <p className="text-muted-foreground">{t('subtitle')}</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm">
              <ShieldCheck className="w-4 h-4 mr-2" />
              {t('safety_center')}
            </Button>
            <Button size="sm">
              <Plus className="w-4 h-4 mr-2" />
              {t('create_group')}
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-12 max-w-2xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input 
            className="pl-10 h-12 text-lg bg-card border-border shadow-sm focus:ring-primary"
            placeholder={t('search_placeholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-muted-foreground">{t('connecting')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* Groups Column */}
            <div className="lg:col-span-1 space-y-8">
              <div>
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <Heart className="w-5 h-5 text-primary" />
                  {t('active_communities')}
                </h3>
                {filteredGroups.length === 0 ? (
                  <Card className="p-8 text-center border-dashed">
                    <p className="text-muted-foreground text-sm">{t('no_groups_found')}</p>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    {filteredGroups.map(group => (
                      <Card key={group.id} className="hover:border-primary transition-colors cursor-pointer group">
                        <CardHeader className="p-4">
                          <div className="flex items-center justify-between mb-1">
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
                  <CardTitle className="text-base">{t('moderation_policy')}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground leading-relaxed">
                  {t('policy_desc')}
                </CardContent>
              </Card>
            </div>

            {/* Posts Column */}
            <div className="lg:col-span-2 space-y-8">
              <div>
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-secondary" />
                  {t('global_feed')}
                </h3>
                {recentPosts.length === 0 ? (
                  <div className="text-center py-20 bg-muted/20 rounded-2xl border-2 border-dashed">
                    <p className="text-muted-foreground">{t('quiet_feed')}</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {recentPosts.map(post => (
                      <Card key={post.id} className="p-4">
                        <p className="text-sm font-semibold">
                          {post.users?.display_name || t('anonymous_user')}
                        </p>
                        <p className="mt-2 text-sm">{post.content}</p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {new Date(post.created_at).toLocaleDateString()}
                        </p>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
              <Button variant="outline" className="w-full" asChild>
                <Link href="/community/feed">{t('view_more_posts')} <ArrowRight className="ml-2 w-4 h-4" /></Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
