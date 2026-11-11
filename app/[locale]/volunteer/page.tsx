'use client'

import { useState, useEffect, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Calendar, MapPin, Users, Search, Filter, Loader2, Globe } from 'lucide-react'
import { Link } from '@/lib/navigation'

interface VolunteerEvent {
  id: string
  title: string
  description: string | null
  location: string | null
  event_date: string
  needed_volunteers: number
  confirmed_volunteers: number
  category: string | null
  skills_required: string[]
  created_at: string
}

export default function VolunteerPage() {
  const t = useTranslations('volunteer')
  const common = useTranslations('common')
  const [events, setEvents] = useState<VolunteerEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [search, setSearch] = useState('')

  const fetchEvents = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const response = await fetch('/api/volunteer', {
        cache: 'no-store',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error('Volunteer events request failed.')
      setEvents(await response.json() as VolunteerEvent[])
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(fetchEvents)
  }, [fetchEvents])

  const filteredEvents = events.filter(e => 
    e.title?.toLowerCase().includes(search.toLowerCase()) || 
    e.location?.toLowerCase().includes(search.toLowerCase()) ||
    e.skills_required?.some(s => s.toLowerCase().includes(search.toLowerCase()))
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
              <Filter className="w-4 h-4 mr-2" />
              {common('filter')}
            </Button>
            <Button size="sm">
              <Globe className="w-4 h-4 mr-2" />
              {t('remote_support')}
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
        ) : loadError ? (
          <div className="text-center py-32 border-2 border-dashed rounded-2xl" role="alert">
            <h3 className="text-xl font-bold">{common('error')}</h3>
            <Button className="mt-4" variant="outline" onClick={() => void fetchEvents()}>
              {common('try_again')}
            </Button>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="text-center py-32 border-2 border-dashed rounded-2xl">
            <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-bold">{t('no_opportunities')}</h3>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredEvents.map((event) => (
              <Card key={event.id} className="hover:shadow-lg transition-all flex flex-col group">
                <CardHeader>
                  <div className="flex items-center justify-between mb-2">
                    {event.category && <Badge variant="outline">{event.category}</Badge>}
                    <Badge variant="secondary" className="bg-primary/5 text-primary border-primary/20">
                      {event.needed_volunteers - event.confirmed_volunteers} {t('slots_left')}
                    </Badge>
                  </div>
                  <CardTitle className="group-hover:text-primary transition-colors leading-tight">
                    {event.title}
                  </CardTitle>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                    <Users className="w-3 h-3" />
                    {event.location || 'Verified Partner'}
                  </div>
                </CardHeader>
                <CardContent className="flex-grow space-y-4">
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {event.description}
                  </p>
                  
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <MapPin className="w-4 h-4 text-muted-foreground" />
                      <span>{event.location}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="w-4 h-4 text-muted-foreground" />
                      <span>{new Date(event.event_date).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t('required_skills')}</p>
                    <div className="flex flex-wrap gap-1">
                      {event.skills_required?.map(skill => (
                        <Badge key={skill} variant="secondary" className="text-[10px]">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="border-t bg-muted/30 py-4">
                  <Button className="w-full shadow-sm" asChild>
                    <Link href={`/volunteer/${event.id}`}>{t('register')}</Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
