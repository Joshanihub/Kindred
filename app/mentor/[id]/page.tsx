'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Star, ArrowLeft, MapPin, Globe, Calendar, MessageCircle } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function MentorDetailPage() {
  const params = useParams()
  const id = params.id as string
  const [mentor, setMentor] = useState<any | null>(null)
  const [expertise, setExpertise] = useState<any[]>([])
  const [languages, setLanguages] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadMentor() {
      try {
        const { data: mentorData } = await supabase
          .from('mentors')
          .select('*')
          .eq('id', id)
          .single()

        if (mentorData) {
          setMentor(mentorData)

          const { data: expertiseData } = await supabase
            .from('mentor_expertise')
            .select('*')
            .eq('mentor_id', id)

          const { data: languagesData } = await supabase
            .from('mentor_languages')
            .select('*')
            .eq('mentor_id', id)

          if (expertiseData) setExpertise(expertiseData)
          if (languagesData) setLanguages(languagesData)
        }
      } catch (error) {
        console.error('Failed to load mentor:', error)
      } finally {
        setLoading(false)
      }
    }

    loadMentor()
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">Loading...</p>
        </div>
        <Footer />
      </div>
    )
  }

  if (!mentor) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">Mentor not found</p>
            <Button asChild>
              <Link href="/mentor">Back to Mentors</Link>
            </Button>
          </div>
        </div>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <div className="flex-1 container mx-auto px-4 py-12">
        <Button variant="ghost" asChild className="mb-8">
          <Link href="/mentor">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Mentors
          </Link>
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main */}
          <div className="lg:col-span-2 space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold text-foreground">{mentor.name}</h1>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                  {[...Array(Math.round(mentor.rating || 4))].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-secondary text-secondary" />
                  ))}
                </div>
                <span className="text-sm text-muted-foreground">
                  {mentor.rating?.toFixed(1) || '4.0'} ({mentor.reviews_count || 0} reviews)
                </span>
              </div>
              <p className="text-lg text-muted-foreground">{mentor.bio}</p>
            </div>

            {expertise.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-foreground">Expertise</h3>
                <div className="flex flex-wrap gap-2">
                  {expertise.map(exp => (
                    <Badge key={exp.id} variant="secondary">
                      {exp.expertise_area}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {languages.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-foreground">Languages</h3>
                <div className="flex flex-wrap gap-2">
                  {languages.map(lang => (
                    <Badge key={lang.id} variant="outline">
                      {lang.language} ({lang.proficiency_level})
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {mentor.availability && (
              <Card>
                <CardHeader>
                  <CardTitle>Availability</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    <span>{mentor.availability}</span>
                  </div>
                </CardContent>
              </Card>
            )}

            {mentor.bio && (
              <Card>
                <CardHeader>
                  <CardTitle>About</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground whitespace-pre-line">{mentor.bio}</p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle>Connect with {mentor.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {mentor.location && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="w-4 h-4" />
                    <span>{mentor.location}</span>
                  </div>
                )}

                {mentor.timezone && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Globe className="w-4 h-4" />
                    <span>{mentor.timezone}</span>
                  </div>
                )}

                <Button className="w-full" size="lg">
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Start Conversation
                </Button>

                <p className="text-xs text-muted-foreground text-center">
                  Average response time: {mentor.response_time_hours || '2'} hours
                </p>
              </CardContent>
            </Card>

            {mentor.verification_status && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Verification</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Badge variant={mentor.verification_status === 'verified' ? 'default' : 'outline'}>
                      {mentor.verification_status}
                    </Badge>
                    {mentor.verification_date && (
                      <p className="text-xs text-muted-foreground">
                        Verified on {new Date(mentor.verification_date).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  )
}
