'use client'

import { FormEvent, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { AlertCircle, Bell, MapPin, Radio, ShieldCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'
import { Link } from '@/lib/navigation'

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
  const t = useTranslations('awareness')
  const common = useTranslations('common')
  const auth = useTranslations('auth')
  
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
              {t('title')}
            </h1>
            <p className="text-muted-foreground">
              {t('subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-muted-foreground">
            <Radio className="h-4 w-4 text-green-600" />
            {t('realtime_updates')}
          </div>
        </div>

        <Card className="grid gap-4 p-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label>{t('severity_label') || 'Severity'}</Label>
            <Select value={severity} onValueChange={setSeverity}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('all_severities')}</SelectItem>
                <SelectItem value="red">{t('emergency_red')}</SelectItem>
                <SelectItem value="yellow">{t('developing_yellow')}</SelectItem>
                <SelectItem value="blue">{t('info_blue')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{t('source')}</Label>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="database">{t('database_verified')}</SelectItem>
                <SelectItem value="reliefweb">{t('reliefweb')}</SelectItem>
                <SelectItem value="gdacs">{t('gdacs')}</SelectItem>
                <SelectItem value="external">{t('external_feeds')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button onClick={fetchAlerts} variant="outline" className="w-full">{common('refresh') || 'Refresh'}</Button>
          </div>
        </Card>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        {loading ? (
          <Card className="p-8 text-center text-muted-foreground">{common('loading')}</Card>
        ) : activeAlerts.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">{t('no_alerts') || 'No active crisis alerts found.'}</Card>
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
                    <Link href={`/maps?focus=${encodeURIComponent(alert.location_name)}`}>{common('view_map') || 'View Map'}</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/supply-hub?crisis=${alert.id}`}>{t('coordinate_supplies')}</Link>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => subscribeToAlert(alert)}>
                    <Bell className="mr-2 h-4 w-4" />
                    {t('get_updates')}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Card className="p-6">
          <h2 className="mb-4 text-xl font-bold">{t('create_alert')}</h2>
          <form onSubmit={createAlert} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="title">{common('title') || 'Title'}</Label>
              <Input id="title" name="title" required minLength={3} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="crisis_type">{t('type_label') || 'Crisis type'}</Label>
              <Input id="crisis_type" name="crisis_type" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location_name">{common('location') || 'Location'}</Label>
              <Input id="location_name" name="location_name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="severity_level">{t('severity_label') || 'Severity'}</Label>
              <Select name="severity_level" defaultValue="blue">
                <SelectTrigger id="severity_level"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="red">{t('emergency_red')}</SelectItem>
                  <SelectItem value="yellow">{t('developing_yellow')}</SelectItem>
                  <SelectItem value="blue">{t('info_blue')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="latitude">{t('latitude_label') || 'Latitude'}</Label>
                <Input id="latitude" name="latitude" type="number" step="any" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="longitude">{t('longitude_label') || 'Longitude'}</Label>
                <Input id="longitude" name="longitude" type="number" step="any" />
              </div>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="description">{common('description') || 'Description'}</Label>
              <Textarea id="description" name="description" required minLength={10} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={submitting}>{submitting ? t('creating') : t('create_alert')}</Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
