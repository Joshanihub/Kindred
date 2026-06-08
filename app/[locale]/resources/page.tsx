'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Search, Loader2, BookOpen, Shield, Heart, FileText, Globe, Download } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Link } from '@/lib/navigation'
import { createClient } from '@/lib/supabase/client'

interface Resource {
  id: string
  title: string
  description: string
  category: string
  type: string
  url?: string
}


const supabase = createClient()

export default function ResourcesPage() {
  const t = useTranslations('resources')
  const [resources, setResources] = useState<Resource[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function fetchResources() {
      try {
        setLoading(true)
        // Fetching from legal_resources as a primary source for now
        const { data, error } = await supabase
          .from('legal_resources')
          .select('*')
          .order('title', { ascending: true })

        if (error) throw error
        setResources(data || [])
      } catch (err) {
        console.error('Failed to fetch resources:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchResources()
  }, [])

  const filteredResources = resources.filter(r => 
    r.title?.toLowerCase().includes(search.toLowerCase()) || 
    r.description?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-3xl mx-auto text-center mb-16 space-y-4">
          <h1 className="text-4xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground text-lg">
            {t('subtitle')}
          </p>
          <div className="relative max-w-xl mx-auto pt-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input 
              className="pl-10 h-12 bg-card shadow-sm"
              placeholder={t('search_placeholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredResources.length === 0 ? (
              <div className="col-span-full text-center py-10">
                <p className="text-muted-foreground">{t('no_resources')}</p>
              </div>
            ) : filteredResources.map((resource) => (
              <Card key={resource.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="secondary">{resource.category}</Badge>
                    {resource.type === 'pdf' && <FileText className="w-4 h-4 text-muted-foreground" />}
                  </div>
                  <CardTitle className="text-lg">{resource.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <CardDescription className="line-clamp-3">
                    {resource.description}
                  </CardDescription>
                  <Button variant="outline" className="w-full" asChild>
                    <a href={resource.url || '#'} target="_blank" rel="noopener noreferrer">
                      <Download className="w-4 h-4 mr-2" />
                      {t('view_resource')}
                    </a>
                  </Button>
                </CardContent>
              </Card>
            ))}
            
            {/* Hard-coded operational categories that are always relevant */}
            <Card className="bg-primary/5 border-primary/20">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Shield className="w-5 h-5 text-primary" />
                  {t('safety_protocols')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">{t('safety_desc')}</p>
                <Button variant="link" className="p-0 text-primary">Browse Protocol Library</Button>
              </CardContent>
            </Card>

            <Card className="bg-secondary/5 border-secondary/20">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Globe className="w-5 h-5 text-secondary" />
                  {t('language_kits')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">{t('language_desc')}</p>
                <Button variant="link" className="p-0 text-secondary">Download Language Kits</Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
