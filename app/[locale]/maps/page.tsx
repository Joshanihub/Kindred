'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { AlertTriangle, Map, MapPin, Route } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'
import { TranslatedText } from '@/components/translated-text'

type SafeRoute = {
  id: string
  start_location: string
  end_location: string
  description?: string | null
  difficulty_level?: string | null
  estimated_hours?: number | null
  verified: boolean
}

type Checkpoint = {
  id: string
  location_name: string
  latitude: number
  longitude: number
  checkpoint_type: string
  safety_level?: string | null
}

type DangerZone = {
  id: string
  latitude: number
  longitude: number
  radius_km: number
  danger_type: string
  severity_level: string
}

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export default function MapsPage() {
  const t = useTranslations('maps')
  const common = useTranslations('common')
  
  const [routes, setRoutes] = useState<SafeRoute[]>([])
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([])
  const [zones, setZones] = useState<DangerZone[]>([])
  const [reportType, setReportType] = useState<'route' | 'checkpoint' | 'danger'>('route')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadMapData()
  }, [])

  async function loadMapData() {
    try {
      const [routesRes, checkpointsRes, zonesRes] = await Promise.all([
        fetch('/api/safe-routes?endpoint=routes', { cache: 'no-store' }),
        fetch('/api/safe-routes?endpoint=checkpoints', { cache: 'no-store' }),
        fetch('/api/safe-routes?endpoint=danger_zones', { cache: 'no-store' }),
      ])
      const [routesData, checkpointsData, zonesData] = await Promise.all([routesRes.json(), checkpointsRes.json(), zonesRes.json()])
      if (routesRes.ok) setRoutes(routesData.routes || [])
      if (checkpointsRes.ok) setCheckpoints(checkpointsData.checkpoints || [])
      if (zonesRes.ok) setZones(zonesData.zones || [])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : common('error_loading_data') || 'Failed to load route data')
    }
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    try {
      const token = await getAccessToken()
      if (!token) throw new Error(common('sign_in_required') || 'Sign in before reporting route intelligence.')
      const form = new FormData(event.currentTarget)
      let payload: Record<string, unknown>
      if (reportType === 'route') {
        payload = {
          action: 'report_route',
          start_location: String(form.get('start_location') || ''),
          end_location: String(form.get('end_location') || ''),
          description: String(form.get('description') || ''),
          difficulty_level: String(form.get('difficulty_level') || 'moderate'),
          estimated_hours: form.get('estimated_hours') ? Number(form.get('estimated_hours')) : null,
          geojson_path: {},
        }
      } else if (reportType === 'checkpoint') {
        payload = {
          action: 'report_checkpoint',
          location_name: String(form.get('location_name') || ''),
          latitude: Number(form.get('latitude')),
          longitude: Number(form.get('longitude')),
          checkpoint_type: String(form.get('checkpoint_type') || ''),
          safety_level: String(form.get('safety_level') || 'unknown'),
        }
      } else {
        payload = {
          action: 'report_danger',
          latitude: Number(form.get('latitude')),
          longitude: Number(form.get('longitude')),
          radius_km: Number(form.get('radius_km')),
          danger_type: String(form.get('danger_type') || ''),
          severity_level: String(form.get('severity_level') || 'moderate'),
        }
      }
      const response = await fetch('/api/safe-routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || common('submit_failed') || 'Failed to submit report')
      event.currentTarget.reset()
      setMessage(t('report_submitted') || 'Route intelligence report submitted.')
      await loadMapData()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : common('submit_failed') || 'Failed to submit report')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold"><Map className="h-8 w-8 text-green-700" />{t('title')}</h1>
          <p className="text-muted-foreground">{t('subtitle')}</p>
        </div>
        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><Route className="h-5 w-5" />{t('verified_routes')}</h2>
              {routes.length === 0 ? <p className="text-sm text-muted-foreground">{t('no_routes')}</p> : (
                <div className="grid gap-3">
                  {routes.map((route) => (
                    <div key={route.id} className="rounded-md border p-3">
                      <p className="font-semibold">{route.start_location}<TranslatedText messageKey="ui_text.text_3a59c4ee70a9" />{route.end_location}</p>
                      <p className="text-sm text-muted-foreground">{route.difficulty_level || 'unknown'} {route.estimated_hours ? `| ${route.estimated_hours} ${common('hours') || 'hours'}` : ''}</p>
                      {route.description && <p className="mt-2 text-sm">{route.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <div className="grid gap-6 md:grid-cols-2">
              <Card className="p-6">
                <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><MapPin className="h-5 w-5" />{t('checkpoints')}</h2>
                <div className="space-y-3">
                  {checkpoints.length === 0 ? <p className="text-sm text-muted-foreground">{t('no_checkpoints')}</p> : checkpoints.map((checkpoint) => (
                    <div key={checkpoint.id} className="rounded-md border p-3 text-sm">
                      <p className="font-semibold">{checkpoint.location_name}</p>
                      <p className="text-muted-foreground">{checkpoint.checkpoint_type}<TranslatedText messageKey="ui_text.text_5adbc2b8c5c1" />{checkpoint.safety_level}</p>
                    </div>
                  ))}
                </div>
              </Card>
              <Card className="p-6">
                <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><AlertTriangle className="h-5 w-5" />{t('danger_zones')}</h2>
                <div className="space-y-3">
                  {zones.length === 0 ? <p className="text-sm text-muted-foreground">{t('no_danger_zones')}</p> : zones.map((zone) => (
                    <div key={zone.id} className="rounded-md border p-3 text-sm">
                      <p className="font-semibold">{zone.danger_type}</p>
                      <p className="text-muted-foreground">{zone.severity_level}<TranslatedText messageKey="ui_text.text_5adbc2b8c5c1" />{zone.radius_km} {common('km_radius') || 'km radius'}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
          <Card className="p-6">
            <h2 className="mb-4 text-xl font-bold">{t('report_intel')}</h2>
            <form onSubmit={submitReport} className="space-y-4">
              <div className="space-y-2">
                <Label>{t('report_type')}</Label>
                <Select value={reportType} onValueChange={(value: 'route' | 'checkpoint' | 'danger') => setReportType(value)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="route">{t('safe_route')}</SelectItem>
                    <SelectItem value="checkpoint">{t('checkpoint')}</SelectItem>
                    <SelectItem value="danger">{t('danger_zone')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {reportType === 'route' ? (
                <>
                  <div className="space-y-2"><Label htmlFor="start_location">{t('start_label')}</Label><Input id="start_location" name="start_location" required /></div>
                  <div className="space-y-2"><Label htmlFor="end_location">{t('end_label')}</Label><Input id="end_location" name="end_location" required /></div>
                  <div className="space-y-2"><Label htmlFor="difficulty_level">{t('difficulty_label')}</Label><Input id="difficulty_level" name="difficulty_level" defaultValue="moderate" /></div>
                  <div className="space-y-2"><Label htmlFor="estimated_hours">{t('hours_label')}</Label><Input id="estimated_hours" name="estimated_hours" type="number" step="any" /></div>
                  <div className="space-y-2"><Label htmlFor="description">{t('description_label')}</Label><Textarea id="description" name="description" /></div>
                </>
              ) : (
                <>
                  {reportType === 'checkpoint' && <div className="space-y-2"><Label htmlFor="location_name">{t('location_name_label')}</Label><Input id="location_name" name="location_name" required /></div>}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2"><Label htmlFor="latitude">{t('latitude_label')}</Label><Input id="latitude" name="latitude" type="number" step="any" required /></div>
                    <div className="space-y-2"><Label htmlFor="longitude">{t('longitude_label')}</Label><Input id="longitude" name="longitude" type="number" step="any" required /></div>
                  </div>
                  {reportType === 'checkpoint' ? (
                    <>
                      <div className="space-y-2"><Label htmlFor="checkpoint_type">{t('checkpoint_type_label')}</Label><Input id="checkpoint_type" name="checkpoint_type" required /></div>
                      <div className="space-y-2"><Label htmlFor="safety_level">{t('safety_level_label')}</Label><Input id="safety_level" name="safety_level" defaultValue="unknown" /></div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-2"><Label htmlFor="danger_type">{t('danger_type_label')}</Label><Input id="danger_type" name="danger_type" required /></div>
                      <div className="space-y-2"><Label htmlFor="severity_level">{t('severity_label')}</Label><Input id="severity_level" name="severity_level" defaultValue="moderate" /></div>
                      <div className="space-y-2"><Label htmlFor="radius_km">{t('radius_label')}</Label><Input id="radius_km" name="radius_km" type="number" step="any" required /></div>
                    </>
                  )}
                </>
              )}
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? t('submitting_report') : t('submit_report')}</Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  )
}
