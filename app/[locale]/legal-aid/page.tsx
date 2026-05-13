'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Scale, Globe } from 'lucide-react'

interface Lawyer {
  id: string
  specialization: string
  languages_spoken: string[]
  provides_pro_bono: boolean
}

export default function LegalAidPage() {
  const t = useTranslations()
  const [tab, setTab] = useState<'lawyers' | 'resources'>('lawyers')
  const [lawyers, setLawyers] = useState<Lawyer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchLawyers()
  }, [])

  async function fetchLawyers() {
    try {
      setLoading(true)
      const response = await fetch('/api/legal-aid?endpoint=lawyers')
      const data = await response.json()
      setLawyers(data.lawyers || [])
    } catch (error) {
      console.error('Failed to fetch lawyers:', error)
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
            <Scale className="w-8 h-8" />
            Legal Aid Services
          </h1>
          <p className="text-muted-foreground">
            Free legal help for immigration, asylum, and refugee cases
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-8">
          <Button
            onClick={() => setTab('lawyers')}
            variant={tab === 'lawyers' ? 'default' : 'outline'}
          >
            Find a Lawyer
          </Button>
          <Button
            onClick={() => setTab('resources')}
            variant={tab === 'resources' ? 'default' : 'outline'}
          >
            Resources
          </Button>
        </div>

        {/* Lawyers */}
        {tab === 'lawyers' && (
          <div className="space-y-4">
            {loading ? (
              <p className="text-muted-foreground">Loading lawyers...</p>
            ) : lawyers.length === 0 ? (
              <Card className="p-6 text-center">
                <p className="text-muted-foreground">No lawyers available</p>
              </Card>
            ) : (
              <div className="grid gap-4">
                {lawyers.map((lawyer) => (
                  <Card key={lawyer.id} className="p-6">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-bold">{lawyer.specialization}</h3>
                        <p className="text-sm text-muted-foreground">
                          {lawyer.languages_spoken.join(', ')}
                        </p>
                      </div>
                      {lawyer.provides_pro_bono && (
                        <span className="px-3 py-1 bg-green-100 text-green-900 text-xs font-bold rounded">
                          Pro Bono
                        </span>
                      )}
                    </div>
                    <Button className="w-full">Schedule Consultation</Button>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Resources */}
        {tab === 'resources' && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="p-6">
                <h3 className="font-bold mb-3">Asylum Process Guide</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Step-by-step guide to applying for asylum
                </p>
                <Button variant="outline" className="w-full">Read Guide</Button>
              </Card>
              <Card className="p-6">
                <h3 className="font-bold mb-3">Immigration Documents</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Forms and checklists you need
                </p>
                <Button variant="outline" className="w-full">View Documents</Button>
              </Card>
              <Card className="p-6">
                <h3 className="font-bold mb-3">Your Rights</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Know your legal rights as a refugee
                </p>
                <Button variant="outline" className="w-full">Learn Rights</Button>
              </Card>
              <Card className="p-6">
                <h3 className="font-bold mb-3">Community Organizations</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Local organizations that help
                </p>
                <Button variant="outline" className="w-full">Find Organizations</Button>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
