'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Calendar, MapPin, Users, Search, Filter, Loader2, Clock, Globe } from 'lucide-react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

interface VolunteerEvent {
  id: string
  title: string
  description: string
  location: string
  event_date: string
  slots_available: number
  category: string
  skills_required: string[]
  organization?: {
    name: string
  }
  created_at: string
}

export default function VolunteerPage() {
  const t = useTranslations('volunteer')
  const [events, setEvents] = useState<VolunteerEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function fetchEvents() {
      try {
        setLoading(true)
        const { data, error } = await supabase
          .from('volunteer_events')
          .select('*, organization:organizations(name)')
          .order('event_date', { ascending: true })

        if (error) throw error
        setEvents(data || [])
      } catch (err) {
        console.error('Failed to fetch volunteer events:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchEvents()
  }, [])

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
              Volunteer Opportunities
            </h1>
            <p className="text-muted-foreground">Join local and global efforts to make a tangible difference.</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm">
              <Filter className="w-4 h-4 mr-2" />
              Filter
            </Button>
            <Button size="sm">
              <Globe className="w-4 h-4 mr-2" />
              Remote Support
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-12 max-w-2xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input 
            className="pl-10 h-12 text-lg bg-card border-border shadow-sm focus:ring-primary"
            placeholder="Search by skills, location, or cause..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-muted-foreground">Finding opportunities near you...</p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="text-center py-32 border-2 border-dashed rounded-2xl">
            <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-bold">No opportunities found</h3>
            <p className="text-muted-foreground mt-2">Check back soon or update your skills to find better matches.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredEvents.map((event) => (
              <Card key={event.id} className="hover:shadow-lg transition-all flex flex-col group">
                <CardHeader>
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="outline">{event.category}</Badge>
                    <Badge variant="secondary" className="bg-primary/5 text-primary border-primary/20">
                      {event.slots_available} slots left
                    </Badge>
                  </div>
                  <CardTitle className="group-hover:text-primary transition-colors leading-tight">
                    {event.title}
                  </CardTitle>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                    <Users className="w-3 h-3" />
                    {event.organization?.name || 'Verified Partner'}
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
                    <div className="flex items-center gap-2 text-sm">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span>{new Date(event.event_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Required Skills</p>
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
                    <Link href={`/volunteer/${event.id}`}>Register to Help</Link>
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
