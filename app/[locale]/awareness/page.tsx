'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AlertCircle, Globe, Search, Filter, Share2, ArrowUpRight, Loader2, MapPin } from 'lucide-react'
import { Link } from '@/lib/navigation'
import { createClient } from '@/lib/supabase/client'
import { TranslatedText } from '@/components/translated-text'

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


const supabase = createClient()

export default function AwarenessPage() {
  const t = useTranslations('awareness')
  const common = useTranslations('common')
  const home = useTranslations('home')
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
              {t('title')}
            </h1>
            <p className="text-muted-foreground">{t('subtitle')}</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm">
              <Filter className="w-4 h-4 mr-2" />
              {common('filter')}
            </Button>
            <Button size="sm">
              <Share2 className="w-4 h-4 mr-2" />
              {t('share')}
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-12 max-w-2xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input 
            className="pl-10 h-12 text-lg bg-card border-border shadow-sm focus:ring-primary"
            placeholder={common('search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-muted-foreground">{common('loading')}</p>
          </div>
        ) : filteredUpdates.length === 0 ? (
          <div className="text-center py-32 border-2 border-dashed rounded-2xl">
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-bold">{t('no_updates')}</h3>
            <Button variant="link" className="mt-4" onClick={() => setSearch('')}>{common('clear_search')}</Button>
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
                        {t('source')}<TranslatedText messageKey="ui_text.text_ceca32e90472" />{update.source}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <p className="text-muted-foreground leading-relaxed">
                      {update.content}
                    </p>
                    <div className="flex items-center justify-between pt-4 border-t border-border/50">
                      <div className="text-sm font-medium text-foreground">
                        {t('estimated_impact')}<TranslatedText messageKey="ui_text.text_ceca32e90472" /><span className="text-primary">{update.impact_count?.toLocaleString() || 0}<TranslatedText messageKey="ui_text.text_f81b8f18b5a8" />{home('people')}</span>
                      </div>
                      <div className="flex gap-3">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/awareness/${update.id}`}>{t('full_analysis')}</Link>
                        </Button>
                        <Button size="sm" asChild>
                          <Link href="/campaigns">{t('take_action')} <ArrowUpRight className="ml-2 w-4 h-4" /></Link>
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
                  <CardTitle className="text-lg">{t('live_map')}</CardTitle>
                  <CardDescription>{t('map_desc')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="aspect-video rounded-lg bg-muted flex items-center justify-center border border-border/50">
                    <span className="text-xs text-muted-foreground">{home('interactive_map_module')}</span>
                  </div>
                  <Button className="w-full" variant="outline" asChild>
                    <Link href="/maps">{common('open_map')}</Link>
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">{t('trending')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {['#WaterSecurity', '#DisplacementMaps', '#SafePassage', '#EmergencyLogistics', '#MedChain'].map(tag => (
                      <Badge key={tag} variant="secondary" className="cursor-pointer hover:bg-primary/10 transition-colors">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-accent/5 border-accent/20">
                <CardHeader>
                  <CardTitle className="text-lg">{t('submit_update')}</CardTitle>
                  <CardDescription>{t('submit_desc')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="outline" className="w-full border-accent/50 text-accent hover:bg-accent/10">
                    {common('verification_portal')}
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
