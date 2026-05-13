'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AlertCircle, MapPin, Users } from 'lucide-react'

interface CrisisAlert {
  id: string
  title: string
  description: string
  severity_level: 'blue' | 'yellow' | 'red'
  location_name: string
  crisis_type: string
  created_at: string
}

export default function CrisisPage() {
  const t = useTranslations()
  const [alerts, setAlerts] = useState<CrisisAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all')

  useEffect(() => {
    fetchAlerts()
  }, [selectedSeverity])

  async function fetchAlerts() {
    try {
      setLoading(true)
      const query = selectedSeverity !== 'all' ? `?severity=${selectedSeverity}` : ''
      const response = await fetch(`/api/crisis-alerts${query}`)
      const data = await response.json()
      setAlerts(data.alerts || [])
    } catch (error) {
      console.error('Failed to fetch alerts:', error)
    } finally {
      setLoading(false)
    }
  }

  const getSeverityColor = (level: string) => {
    switch (level) {
      case 'red':
        return 'bg-red-100 border-red-300 text-red-900'
      case 'yellow':
        return 'bg-yellow-100 border-yellow-300 text-yellow-900'
      case 'blue':
        return 'bg-blue-100 border-blue-300 text-blue-900'
      default:
        return 'bg-gray-100'
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <AlertCircle className="w-8 h-8 text-red-500" />
            Global Crisis Alerts
          </h1>
          <p className="text-muted-foreground">
            Real-time verified crisis information and response updates
          </p>
        </div>

        {/* Filters */}
        <div className="flex gap-2 mb-8 flex-wrap">
          <Button
            onClick={() => setSelectedSeverity('all')}
            variant={selectedSeverity === 'all' ? 'default' : 'outline'}
          >
            All Crises
          </Button>
          <Button
            onClick={() => setSelectedSeverity('red')}
            variant={selectedSeverity === 'red' ? 'default' : 'outline'}
            className="bg-red-100 text-red-900 hover:bg-red-200"
          >
            Emergency (Red)
          </Button>
          <Button
            onClick={() => setSelectedSeverity('yellow')}
            variant={selectedSeverity === 'yellow' ? 'default' : 'outline'}
            className="bg-yellow-100 text-yellow-900 hover:bg-yellow-200"
          >
            Developing (Yellow)
          </Button>
          <Button
            onClick={() => setSelectedSeverity('blue')}
            variant={selectedSeverity === 'blue' ? 'default' : 'outline'}
            className="bg-blue-100 text-blue-900 hover:bg-blue-200"
          >
            Information (Blue)
          </Button>
        </div>

        {/* Crisis Alerts List */}
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <p className="text-muted-foreground">Loading crisis alerts...</p>
          </div>
        ) : alerts.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No active crises at this time</p>
          </Card>
        ) : (
          <div className="grid gap-4">
            {alerts.map((alert) => (
              <Card
                key={alert.id}
                className={`p-6 border-2 ${getSeverityColor(alert.severity_level)}`}
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold mb-1">{alert.title}</h2>
                    <div className="flex gap-4 text-sm opacity-75">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        {alert.location_name}
                      </div>
                      <div className="flex items-center gap-1">
                        {alert.crisis_type}
                      </div>
                    </div>
                  </div>
                  <span className={`px-4 py-2 rounded font-semibold capitalize`}>
                    {alert.severity_level}
                  </span>
                </div>

                <p className="mb-4">{alert.description}</p>

                <div className="flex gap-2">
                  <Button>View on Map</Button>
                  <Button variant="outline">How to Help</Button>
                  <Button variant="outline">Get Updates</Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Subscribe Section */}
        <Card className="p-6 mt-8 bg-primary/5 border-primary/20">
          <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
            <Users className="w-5 h-5" />
            Get Notified
          </h3>
          <p className="text-sm text-muted-foreground mb-4">
            Subscribe to crisis alerts in regions you care about. You&apos;ll receive notifications when emergencies occur nearby.
          </p>
          <Button>Subscribe to Alerts</Button>
        </Card>
      </div>
    </div>
  )
}
