'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Heart, Users, MessageSquare } from 'lucide-react'

interface Therapist {
  id: string
  user_id: string
  specializations: string[]
  languages_spoken: string[]
}

interface SupportGroup {
  id: string
  group_name: string
  support_topic: string
}

export default function MentalHealthPage() {
  const t = useTranslations()
  const [tab, setTab] = useState<'therapists' | 'groups' | 'resources'>('therapists')
  const [therapists, setTherapists] = useState<Therapist[]>([])
  const [groups, setGroups] = useState<SupportGroup[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [tab])

  async function fetchData() {
    try {
      setLoading(true)
      if (tab === 'therapists') {
        const response = await fetch('/api/mental-health?endpoint=therapists')
        const data = await response.json()
        setTherapists(data.therapists || [])
      } else if (tab === 'groups') {
        const response = await fetch('/api/mental-health?endpoint=groups')
        const data = await response.json()
        setGroups(data.groups || [])
      }
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <Heart className="w-8 h-8 text-red-500" />
            Mental Health & Trauma Support
          </h1>
          <p className="text-muted-foreground">
            Free counseling, therapy, and peer support for trauma, grief, and displacement
          </p>
        </div>

        {/* Crisis Support Alert */}
        <Card className="p-4 mb-8 bg-red-50 border-red-200">
          <p className="font-bold text-red-900">In Crisis?</p>
          <p className="text-sm text-red-800 mb-3">
            Call our emergency line or connect with a therapist now
          </p>
          <Button className="bg-red-600 hover:bg-red-700">Crisis Support Now</Button>
        </Card>

        {/* Tabs */}
        <div className="flex gap-2 mb-8 flex-wrap">
          <Button
            onClick={() => setTab('therapists')}
            variant={tab === 'therapists' ? 'default' : 'outline'}
            className="gap-2"
          >
            <MessageSquare className="w-4 h-4" />
            Find Therapist
          </Button>
          <Button
            onClick={() => setTab('groups')}
            variant={tab === 'groups' ? 'default' : 'outline'}
            className="gap-2"
          >
            <Users className="w-4 h-4" />
            Support Groups
          </Button>
          <Button
            onClick={() => setTab('resources')}
            variant={tab === 'resources' ? 'default' : 'outline'}
          >
            Resources
          </Button>
        </div>

        {/* Therapists */}
        {tab === 'therapists' && (
          <div className="space-y-4">
            {loading ? (
              <p className="text-muted-foreground">Loading therapists...</p>
            ) : therapists.length === 0 ? (
              <Card className="p-6 text-center">
                <p className="text-muted-foreground">No therapists available</p>
              </Card>
            ) : (
              <div className="grid gap-4">
                {therapists.map((therapist) => (
                  <Card key={therapist.id} className="p-6">
                    <h3 className="text-lg font-bold mb-2">Therapist</h3>
                    <p className="text-sm text-muted-foreground mb-3">
                      Specializes in: {therapist.specializations.join(', ')}
                    </p>
                    <p className="text-sm mb-4">
                      Languages: {therapist.languages_spoken.join(', ')}
                    </p>
                    <Button>Book Session</Button>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Support Groups */}
        {tab === 'groups' && (
          <div className="space-y-4">
            {loading ? (
              <p className="text-muted-foreground">Loading groups...</p>
            ) : groups.length === 0 ? (
              <Card className="p-6 text-center">
                <p className="text-muted-foreground">No support groups available</p>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {groups.map((group) => (
                  <Card key={group.id} className="p-6">
                    <h3 className="text-lg font-bold mb-2">{group.group_name}</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Topic: {group.support_topic}
                    </p>
                    <Button variant="outline" className="w-full">Join Group</Button>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Resources */}
        {tab === 'resources' && (
          <div className="space-y-4">
            <Card className="p-6">
              <h3 className="font-bold mb-4">Mental Health Resources</h3>
              <ul className="space-y-3 text-sm">
                <li className="flex gap-3">
                  <span className="font-bold text-primary">•</span>
                  <div>
                    <p className="font-semibold">Trauma & PTSD Guide</p>
                    <p className="text-muted-foreground">Understanding and healing from traumatic experiences</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="font-bold text-primary">•</span>
                  <div>
                    <p className="font-semibold">Grief & Loss Support</p>
                    <p className="text-muted-foreground">Processing loss during displacement</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="font-bold text-primary">•</span>
                  <div>
                    <p className="font-semibold">Anxiety Management</p>
                    <p className="text-muted-foreground">Practical techniques for crisis anxiety</p>
                  </div>
                </li>
              </ul>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
