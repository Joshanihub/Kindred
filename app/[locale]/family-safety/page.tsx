'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Heart, Users, PhoneOff } from 'lucide-react'

export default function FamilySafetyPage() {
  const t = useTranslations()
  const [tab, setTab] = useState<'checkin' | 'missing' | 'family'>('checkin')

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <Heart className="w-8 h-8 text-red-500" />
            Family Safety & Reunification
          </h1>
          <p className="text-muted-foreground">
            Stay connected with loved ones during crises. No internet? Text us your status.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-8 flex-wrap">
          <Button
            onClick={() => setTab('checkin')}
            variant={tab === 'checkin' ? 'default' : 'outline'}
          >
            Safety Check-In
          </Button>
          <Button
            onClick={() => setTab('missing')}
            variant={tab === 'missing' ? 'default' : 'outline'}
          >
            Find Missing Persons
          </Button>
          <Button
            onClick={() => setTab('family')}
            variant={tab === 'family' ? 'default' : 'outline'}
          >
            Family Connections
          </Button>
        </div>

        {/* Check-In Tab */}
        {tab === 'checkin' && (
          <div className="space-y-4">
            <Card className="p-6 border-2 border-green-300 bg-green-50">
              <h2 className="text-2xl font-bold mb-4 text-green-900">I&apos;m Safe</h2>
              <p className="text-sm text-green-800 mb-4">
                Notify family and ACCORD that you are safe
              </p>
              <Button className="w-full bg-green-600 hover:bg-green-700 mb-4">
                Send Safety Signal
              </Button>
              <p className="text-xs text-green-700">Works even with SMS if no internet</p>
            </Card>

            <Card className="p-6 border-2 border-orange-300 bg-orange-50">
              <h2 className="text-2xl font-bold mb-4 text-orange-900">Need Help</h2>
              <p className="text-sm text-orange-800 mb-4">
                Tell us where you are and what you need
              </p>
              <Button className="w-full bg-orange-600 hover:bg-orange-700 mb-4">
                Send Distress Alert
              </Button>
              <p className="text-xs text-orange-700">Mentors and volunteers will see this immediately</p>
            </Card>

            <Card className="p-6">
              <h3 className="font-bold mb-3">Recent Check-Ins</h3>
              <p className="text-sm text-muted-foreground">No check-ins yet from your family</p>
            </Card>
          </div>
        )}

        {/* Missing Persons Tab */}
        {tab === 'missing' && (
          <div className="space-y-4">
            <Button className="w-full gap-2">
              <Users className="w-4 h-4" />
              Report Missing Person
            </Button>

            <Card className="p-6">
              <h3 className="font-bold mb-4">Search Missing Persons Database</h3>
              <input
                type="text"
                placeholder="Search by name..."
                className="w-full px-4 py-2 border rounded-lg mb-4"
              />
              <p className="text-sm text-muted-foreground">
                Search active crisis regions for missing persons matching your family member descriptions
              </p>
            </Card>

            <div className="grid gap-4">
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">
                  No matching missing persons found
                </p>
              </Card>
            </div>
          </div>
        )}

        {/* Family Tab */}
        {tab === 'family' && (
          <div className="space-y-4">
            <Button className="w-full gap-2">
              <Users className="w-4 h-4" />
              Add Family Member
            </Button>

            <Card className="p-6">
              <h3 className="font-bold mb-4">Your Family Network</h3>
              <p className="text-sm text-muted-foreground">
                No family members added yet. Add people you want to track during emergencies.
              </p>
            </Card>

            <Card className="p-6 bg-blue-50 border-blue-200">
              <h3 className="font-bold mb-2">Privacy Protected</h3>
              <p className="text-sm">
                Family connections are private. Only shared people can see your status. Location data encrypted.
              </p>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
