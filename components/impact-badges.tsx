'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ShieldCheck, Award, Zap, Anchor } from 'lucide-react'
import { TranslatedText } from '@/components/translated-text'

interface ImpactBadge {
  id: string
  type: 'donation' | 'volunteer' | 'organizer' | 'first_responder'
  label: string
  description: string
  stellar_tx_id?: string
}

const DEMO_BADGES: ImpactBadge[] = [
  { id: '1', type: 'donation', label: 'Life Saver', description: 'Donated over $500 to critical medical campaigns', stellar_tx_id: 'GC...X1' },
  { id: '2', type: 'volunteer', label: 'Community Pillar', description: 'Completed 50+ hours of verified volunteering' },
  { id: '3', type: 'first_responder', label: 'Crisis Hero', description: 'Active during the 2026 Coastal Flood event', stellar_tx_id: 'GC...X2' },
]

export function ImpactBadges() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Award className="h-5 w-5 text-secondary" /><TranslatedText messageKey="platform.verifiable_title" /></CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4">
        {DEMO_BADGES.map((badge) => (
          <div key={badge.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
            <div className="mt-1">
              {badge.type === 'donation' && <Zap className="h-5 w-5 text-yellow-500" />}
              {badge.type === 'volunteer' && <ShieldCheck className="h-5 w-5 text-green-500" />}
              {badge.type === 'first_responder' && <Anchor className="h-5 w-5 text-blue-500" />}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">{badge.label}</p>
                {badge.stellar_tx_id && (
                  <Badge variant="outline" className="text-[10px] font-mono"><TranslatedText messageKey="ui_text.text_e3b3f4d5ed40" /></Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{badge.description}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
