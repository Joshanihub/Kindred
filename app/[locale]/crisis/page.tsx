'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { FormEvent, useEffect, useMemo, useState } from 'react'
import { AlertCircle, Bell, MapPin, Radio, ShieldCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'

type CrisisAlert = {
  id: string
  title: string
  description: string
  severity_level: 'blue' | 'yellow' | 'red'
  location_name: string
  latitude?: number | null
  longitude?: number | null
  crisis_type: string
  created_at: string
}

const severityStyles: Record<CrisisAlert['severity_level'], string> = {
  red: 'border-red-300 bg-red-50 text-red-950',
  yellow: 'border-amber-300 bg-amber-50 text-amber-950',
  blue: 'border-blue-300 bg-blue-50 text-blue-950',
}

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export default function CrisisPage() {
  const params = useParams()
  const locale = typeof params.locale === 'string' ? params.locale : 'en'
  const localizedHref = (path: string) => (locale === 'en' ? path : `/${locale}${path}`)
  const [alerts, setAlerts] = useState<CrisisAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [severity, setSeverity] = useState('all')
  const [source, setSource] = useState('database')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const activeAlerts = useMemo(() => alerts.filter((alert) => alert.id), [alerts])

  useEffect(() => {
    fetchAlerts()
  }, [severity, source])

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null

    try {
      const supabase = createClient()
      channel = supabase
        .channel('tier1-crisis-alerts')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'crisis_alerts' }, () => {
          if (source === 'database') fetchAlerts()
        })
        .subscribe()
    } catch {
      channel = null
    }

    return () => {
      if (channel) createClient().removeChannel(channel)
    }
  }, [source])

  async function fetchAlerts() {
    setLoading(true)
    setMessage('')

    try {
      const params = new URLSearchParams()
      if (severity !== 'all') params.set('severity', severity)
      if (source !== 'database') params.set('source', source)

      const response = await fetch(`/api/crisis-alerts?${params.toString()}`, { cache: 'no-store' })
      const data = await response.json()

      if (!response.ok) throw new Error(data.error || 'Failed to load crisis alerts')
      setAlerts(data.alerts || [])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load crisis alerts')
      setAlerts([])
    } finally {
      setLoading(false)
    }
  }

  async function subscribeToAlert(alert: CrisisAlert) {
    setMessage('')
    const token = await getAccessToken()
    if (!token) {
      setMessage('Sign in before subscribing to crisis notifications.')
      return
    }

    const response = await fetch('/api/crisis-alerts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: 'subscribe',
        crisis_id: alert.id,
        region: alert.location_name,
        notification_preference: alert.severity_level === 'red' ? 'all' : 'urgent_only',
        distance_preference: 100,
      }),
    })
    const data = await response.json()
    setMessage(response.ok ? `Subscribed to updates for ${alert.location_name}.` : data.error || 'Subscription failed.')
  }

  async function createAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')

    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in as an admin or moderator to create alerts.')

      const form = new FormData(event.currentTarget)
      const payload = {
        action: 'create_alert',
        title: String(form.get('title') || ''),
        description: String(form.get('description') || ''),
        severity_level: String(form.get('severity_level') || 'blue'),
        location_name: String(form.get('location_name') || ''),
        latitude: form.get('latitude') ? Number(form.get('latitude')) : null,
        longitude: form.get('longitude') ? Number(form.get('longitude')) : null,
        crisis_type: String(form.get('crisis_type') || ''),
      }

      const response = await fetch('/api/crisis-alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to create alert')

      event.currentTarget.reset()
      setMessage('Crisis alert created.')
      await fetchAlerts()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to create alert')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold text-foreground">
              <AlertCircle className="h-8 w-8 text-red-500" />
              Global Crisis Alerts
            </h1>
            <p className="text-muted-foreground">
              Verified crisis alerts from ACCORD staff and trusted external feeds.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-muted-foreground">
            <Radio className="h-4 w-4 text-green-600" />
            Realtime database updates enabled when Supabase Realtime is configured
          </div>
        </div>

        <Card className="grid gap-4 p-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label>Severity</Label>
            <Select value={severity} onValueChange={setSeverity}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All severities</SelectItem>
                <SelectItem value="red">Emergency red</SelectItem>
                <SelectItem value="yellow">Developing yellow</SelectItem>
                <SelectItem value="blue">Information blue</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Source</Label>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="database">ACCORD verified database</SelectItem>
                <SelectItem value="reliefweb">ReliefWeb feed</SelectItem>
                <SelectItem value="gdacs">GDACS feed</SelectItem>
                <SelectItem value="external">ReliefWeb + GDACS</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button onClick={fetchAlerts} variant="outline" className="w-full">Refresh</Button>
          </div>
        </Card>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        {loading ? (
          <Card className="p-8 text-center text-muted-foreground">Loading crisis alerts...</Card>
        ) : activeAlerts.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">No active crisis alerts found.</Card>
        ) : (
          <div className="grid gap-4">
            {activeAlerts.map((alert) => (
              <Card key={alert.id} className={`border-2 p-6 ${severityStyles[alert.severity_level] || 'bg-card'}`}>
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-2xl font-bold">{alert.title}</h2>
                      <span className="rounded-full bg-background/80 px-3 py-1 text-xs font-bold uppercase">
                        {alert.severity_level}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm opacity-80">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" />
                        {alert.location_name}
                      </span>
                      <span>{alert.crisis_type}</span>
                      <span>{new Date(alert.created_at).toLocaleString()}</span>
                    </div>
                    <p>{alert.description}</p>
                  </div>
                  <ShieldCheck className="h-6 w-6 shrink-0" />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link href={localizedHref(`/maps?focus=${encodeURIComponent(alert.location_name)}`)}>View Map</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={localizedHref(`/supply-hub?crisis=${alert.id}`)}>Coordinate Supplies</Link>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => subscribeToAlert(alert)}>
                    <Bell className="mr-2 h-4 w-4" />
                    Get Updates
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Card className="p-6">
          <h2 className="mb-4 text-xl font-bold">Create verified alert</h2>
          <form onSubmit={createAlert} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" required minLength={3} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="crisis_type">Crisis type</Label>
              <Input id="crisis_type" name="crisis_type" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location_name">Location</Label>
              <Input id="location_name" name="location_name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="severity_level">Severity</Label>
              <Select name="severity_level" defaultValue="blue">
                <SelectTrigger id="severity_level"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="red">Red emergency</SelectItem>
                  <SelectItem value="yellow">Yellow developing</SelectItem>
                  <SelectItem value="blue">Blue information</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="latitude">Latitude</Label>
                <Input id="latitude" name="latitude" type="number" step="any" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="longitude">Longitude</Label>
                <Input id="longitude" name="longitude" type="number" step="any" />
              </div>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" name="description" required minLength={10} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={submitting}>{submitting ? 'Creating...' : 'Create Alert'}</Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
