'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Star, MapPin, MessageCircle, AlertCircle } from 'lucide-react'

interface Mentor {
  id: string
  name: string
  expertise: string[]
  languages: string[]
  rating: number
  totalRatings: number
  location: string
  availability: string
  responseTime: number
  isVerified: boolean
  image?: string
  inCrisisMode: boolean
}

const mockMentors: Mentor[] = [
  {
    id: '1',
    name: 'Dr. Sarah Johnson',
    expertise: ['Medical', 'Emergency Response'],
    languages: ['English', 'Spanish'],
    rating: 4.9,
    totalRatings: 127,
    location: 'New York, USA',
    availability: 'full-time',
    responseTime: 15,
    isVerified: true,
    inCrisisMode: true
  },
  {
    id: '2',
    name: 'Ahmed Hassan',
    expertise: ['Legal Aid', 'Refugee Support'],
    languages: ['English', 'Arabic', 'Farsi'],
    rating: 4.7,
    totalRatings: 94,
    location: 'Berlin, Germany',
    availability: 'part-time',
    responseTime: 30,
    isVerified: true,
    inCrisisMode: false
  },
  {
    id: '3',
    name: 'Maria Garcia',
    expertise: ['Food Security', 'Nutrition'],
    languages: ['Spanish', 'English', 'Portuguese'],
    rating: 4.8,
    totalRatings: 112,
    location: 'Mexico City, Mexico',
    availability: 'on-call',
    responseTime: 60,
    isVerified: true,
    inCrisisMode: false
  },
  {
    id: '4',
    name: 'Liu Wei',
    expertise: ['Education', 'Child Protection'],
    languages: ['Mandarin', 'English'],
    rating: 4.6,
    totalRatings: 78,
    location: 'Shanghai, China',
    availability: 'part-time',
    responseTime: 45,
    isVerified: true,
    inCrisisMode: false
  },
]

export default function MentorPage() {
  const t = useTranslations('mentor')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedExpertise, setSelectedExpertise] = useState<string | null>(null)
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null)

  const allExpertise = Array.from(new Set(mockMentors.flatMap(m => m.expertise)))
  const allLanguages = Array.from(new Set(mockMentors.flatMap(m => m.languages)))

  const filteredMentors = mockMentors.filter(mentor => {
    const matchesSearch = mentor.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mentor.expertise.some(e => e.toLowerCase().includes(searchQuery.toLowerCase()))
    const matchesExpertise = !selectedExpertise || mentor.expertise.includes(selectedExpertise)
    const matchesLanguage = !selectedLanguage || mentor.languages.includes(selectedLanguage)
    return matchesSearch && matchesExpertise && matchesLanguage
  })

  return (
    <main className="min-h-screen bg-background py-8">
      <div className="container mx-auto px-4 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-foreground">{t('title')}</h1>
          <p className="text-lg text-muted-foreground">{t('subtitle')}</p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0" />
          <p className="text-sm text-blue-900">
            {t('in_crisis')}: {mockMentors.filter(m => m.inCrisisMode).length} mentors are on standby for emergency support
          </p>
        </div>

        <div className="space-y-4">
          <Input
            placeholder={t('search_expertise')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-base"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold">{t('filter_language')}</label>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={selectedLanguage === null ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedLanguage(null)}
                >
                  All
                </Button>
                {allLanguages.map(lang => (
                  <Button
                    key={lang}
                    variant={selectedLanguage === lang ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedLanguage(lang)}
                  >
                    {lang}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold">{t('filter_availability')}</label>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm">Full-time</Button>
                <Button variant="outline" size="sm">Part-time</Button>
                <Button variant="outline" size="sm">On-call</Button>
              </div>
            </div>
          </div>
        </div>

        {filteredMentors.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">{t('no_mentors')}</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMentors.map((mentor) => (
              <Card key={mentor.id} className="p-6 space-y-4 hover:shadow-lg transition-shadow">
                {mentor.inCrisisMode && (
                  <div className="flex items-center gap-2 text-red-600 text-sm font-semibold">
                    <AlertCircle className="w-4 h-4" />
                    {t('in_crisis')}
                  </div>
                )}

                <div>
                  <h3 className="font-bold text-lg">{mentor.name}</h3>
                  <div className="flex items-center gap-1 mt-1">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span className="text-sm font-semibold">{mentor.rating}</span>
                    <span className="text-xs text-muted-foreground">({mentor.totalRatings})</span>
                  </div>
                </div>

                {mentor.isVerified && (
                  <Badge variant="default" className="w-fit">{t('profile')} Verified</Badge>
                )}

                <div className="space-y-2">
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground mb-1">{t('expertise')}</p>
                    <div className="flex flex-wrap gap-1">
                      {mentor.expertise.map((exp, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs">
                          {exp}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-muted-foreground mb-1">{t('languages')}</p>
                    <div className="flex flex-wrap gap-1">
                      {mentor.languages.map((lang, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {lang}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MapPin className="w-3 h-3" />
                    {mentor.location}
                  </div>

                  <div className="text-xs text-muted-foreground">
                    {t('response_time')}: ~{mentor.responseTime} min
                  </div>
                </div>

                <div className="flex gap-2 pt-2 border-t">
                  <Button className="flex-1" size="sm">
                    <MessageCircle className="w-4 h-4 mr-2" />
                    {t('message')}
                  </Button>
                  <Button variant="outline" className="flex-1" size="sm">
                    {t('profile')}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
