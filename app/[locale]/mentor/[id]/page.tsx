'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Star, ArrowLeft, MapPin, Globe, Calendar, MessageCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { TranslatedText } from '@/components/translated-text'


const supabase = createClient()

type MentorRecord = {
  id: string
  name: string
  rating: number | null
  reviews_count: number | null
  bio: string | null
  availability: string | null
  location: string | null
  timezone: string | null
  response_time_hours: number | null
  verification_status: string | null
  verification_date: string | null
}

type MentorExpertise = { id: string; expertise_area: string }
type MentorLanguage = { id: string; language: string; proficiency_level: string }

export default function MentorDetailPage() {
  const params = useParams()
  const id = params.id as string
  const [mentor, setMentor] = useState<MentorRecord | null>(null)
  const [expertise, setExpertise] = useState<MentorExpertise[]>([])
  const [languages, setLanguages] = useState<MentorLanguage[]>([])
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
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground"><TranslatedText messageKey="common.loading" /></p>
        </div>
      </div>
    )
  }

  if (!mentor) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_ed4039717695" /></p>
            <Button asChild>
              <Link href="/mentor"><TranslatedText messageKey="ui_text.text_d4b9009bf46c" /></Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-12">
        <Button variant="ghost" asChild className="mb-8">
          <Link href="/mentor">
            <ArrowLeft className="w-4 h-4 mr-2" /><TranslatedText messageKey="ui_text.text_d4b9009bf46c" /></Link>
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
                  {mentor.rating?.toFixed(1) || '4.0'}<TranslatedText messageKey="ui_text.text_d21048c5c5b0" />{mentor.reviews_count || 0}<TranslatedText messageKey="ui_text.text_8833c3a85ece" /></span>
              </div>
              <p className="text-lg text-muted-foreground">{mentor.bio}</p>
            </div>

            {expertise.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-foreground"><TranslatedText messageKey="mentor.expertise" /></h3>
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
                <h3 className="text-2xl font-bold text-foreground"><TranslatedText messageKey="mentor.languages" /></h3>
                <div className="flex flex-wrap gap-2">
                  {languages.map(lang => (
                    <Badge key={lang.id} variant="outline">
                      {lang.language}<TranslatedText messageKey="ui_text.text_d21048c5c5b0" />{lang.proficiency_level}<TranslatedText messageKey="ui_text.text_e7064f0b80f6" /></Badge>
                  ))}
                </div>
              </div>
            )}

            {mentor.availability && (
              <Card>
                <CardHeader>
                  <CardTitle><TranslatedText messageKey="ui_text.text_681b5b5ae10b" /></CardTitle>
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
                  <CardTitle><TranslatedText messageKey="common.about" /></CardTitle>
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
                <CardTitle><TranslatedText messageKey="ui_text.text_e96c705e87b4" />{mentor.name}</CardTitle>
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
                  <MessageCircle className="w-4 h-4 mr-2" /><TranslatedText messageKey="ui_text.text_0aee2bdc37a5" /></Button>

                <p className="text-xs text-muted-foreground text-center"><TranslatedText messageKey="ui_text.text_6d30d939f268" />{mentor.response_time_hours || '2'}<TranslatedText messageKey="ui_text.text_81e3f0c09f7a" /></p>
              </CardContent>
            </Card>

            {mentor.verification_status && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm"><TranslatedText messageKey="resources.verification" /></CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Badge variant={mentor.verification_status === 'verified' ? 'default' : 'outline'}>
                      {mentor.verification_status}
                    </Badge>
                    {mentor.verification_date && (
                      <p className="text-xs text-muted-foreground"><TranslatedText messageKey="ui_text.text_4eca4fb79d87" />{new Date(mentor.verification_date).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
