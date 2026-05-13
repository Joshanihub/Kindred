'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Calendar, MapPin, Clock, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { VolunteerEvent, Cause } from '@/lib/types'
import { format } from 'date-fns'

export default function VolunteerPage() {
  const [events, setEvents] = useState<(VolunteerEvent & { cause?: Cause })[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadEvents() {
      try {
        const { data: eventsData } = await supabase
          .from('volunteer_events')
          .select('*, cause:causes(*)')
          .order('event_date', { ascending: true })

        if (eventsData) {
          setEvents(eventsData)
        }
      } catch (error) {
        console.error('Failed to load events:', error)
      } finally {
        setLoading(false)
      }
    }

    loadEvents()
  }, [])

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      {/* Hero */}
      <section className="bg-gradient-to-r from-secondary/10 to-primary/10 border-b border-border py-12">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
            Volunteer Opportunities
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Find ways to contribute your time and skills to meaningful causes.
          </p>
        </div>
      </section>

      <div className="flex-1 container mx-auto px-4 py-12">
        {/* Events List */}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading opportunities...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No volunteer opportunities available yet.</p>
          </div>
        ) : (
          <div className="space-y-6 max-w-3xl">
            {events.map(event => (
              <Card key={event.id} className="hover:border-secondary transition-colors">
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <Badge variant="outline" className="mb-2">
                        {event.cause?.name || 'General'}
                      </Badge>
                      <CardTitle className="text-xl">{event.title}</CardTitle>
                      <CardDescription>{event.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {event.event_date && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="w-4 h-4" />
                        <span>{format(new Date(event.event_date), 'MMM d, yyyy h:mm a')}</span>
                      </div>
                    )}

                    {event.duration_minutes && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="w-4 h-4" />
                        <span>{event.duration_minutes} minutes</span>
                      </div>
                    )}

                    {event.location && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="w-4 h-4" />
                        <span>{event.location}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="w-4 h-4" />
                      <span>
                        {event.confirmed_volunteers}/{event.needed_volunteers} volunteers
                      </span>
                    </div>
                  </div>

                  {event.impact_description && (
                    <div className="p-3 rounded-lg bg-secondary/5 border border-secondary/20">
                      <p className="text-sm">
                        <span className="font-semibold text-foreground">Expected Impact: </span>
                        <span className="text-muted-foreground">{event.impact_description}</span>
                      </p>
                    </div>
                  )}

                  <Button className="w-full">
                    Sign Up to Volunteer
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
