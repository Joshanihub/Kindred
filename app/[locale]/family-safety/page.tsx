'use client'

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Heart, Search, ShieldAlert, Users } from 'lucide-react'
import { ScreenReaderAnnouncer } from '@/components/sr-announcer'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createClient } from '@/lib/supabase/client'

type MissingPerson = {
  id: string
  first_name: string
  last_name: string
  age?: number | null
  gender?: string | null
  description?: string | null
  last_seen_location?: string | null
  created_at: string
}

type SafetyCheckin = {
  id: string
  status: string
  location?: string | null
  message?: string | null
  sent_via: 'web' | 'sms' | 'ussd'
  created_at: string
}

type FamilyConnection = {
  id: string
  family_member_id: string
  relation: string
  status: string
  created_at: string
}

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export default function FamilySafetyPage() {
  const t = useTranslations('family_safety')
  const [tab, setTab] = useState<'checkin' | 'missing' | 'family'>('checkin')
  const [missingPeople, setMissingPeople] = useState<MissingPerson[]>([])
  const [checkins, setCheckins] = useState<SafetyCheckin[]>([])
  const [family, setFamily] = useState<FamilyConnection[]>([])
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const filteredMissing = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return missingPeople
    return missingPeople.filter((person) => (
      `${person.first_name} ${person.last_name}`.toLowerCase().includes(q) ||
      person.last_seen_location?.toLowerCase().includes(q) ||
      person.description?.toLowerCase().includes(q)
    ))
  }, [missingPeople, query])

  const fetchMissingPeople = useCallback(async (): Promise<MissingPerson[]> => {
    const response = await fetch('/api/family-safety?endpoint=missing', { cache: 'no-store' })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Failed to load missing persons')
    return data.missing_persons || []
  }, [])

  const fetchPrivateFamilyData = useCallback(async () => {
    const token = await getAccessToken()
    if (!token) return null

    const headers = { Authorization: `Bearer ${token}` }
    const [checkinsResponse, familyResponse] = await Promise.all([
      fetch('/api/family-safety?endpoint=safety', { headers, cache: 'no-store' }),
      fetch('/api/family-safety?endpoint=family', { headers, cache: 'no-store' }),
    ])
    const [checkinsData, familyData] = await Promise.all([
      checkinsResponse.json(),
      familyResponse.json(),
    ])

    return {
      checkins: checkinsResponse.ok ? checkinsData.checkins || [] : undefined,
      family: familyResponse.ok ? familyData.family_members || [] : undefined,
    }
  }, [])

  const refreshMissingPeople = useCallback(async () => {
    try {
      setMissingPeople(await fetchMissingPeople())
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load missing persons')
    } finally {
      setLoading(false)
    }
  }, [fetchMissingPeople])

  const refreshPrivateFamilyData = useCallback(async () => {
    const data = await fetchPrivateFamilyData()
    if (data?.checkins) setCheckins(data.checkins)
    if (data?.family) setFamily(data.family)
  }, [fetchPrivateFamilyData])

  useEffect(() => {
    let active = true
    void fetchMissingPeople().then((people) => {
      if (active) setMissingPeople(people)
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : 'Failed to load missing persons')
    }).finally(() => {
      if (active) setLoading(false)
    })
    void fetchPrivateFamilyData().then((data) => {
      if (!active || !data) return
      if (data.checkins) setCheckins(data.checkins)
      if (data.family) setFamily(data.family)
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : 'Failed to load family data')
    })
    return () => {
      active = false
    }
  }, [fetchMissingPeople, fetchPrivateFamilyData])

  useEffect(() => {
    let supabase: ReturnType<typeof createClient> | null = null
    const channels: Array<ReturnType<ReturnType<typeof createClient>['channel']>> = []

    try {
      supabase = createClient()
      channels.push(
        supabase.channel('tier1-missing-persons')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'missing_persons' }, refreshMissingPeople)
          .subscribe()
      )
      channels.push(
        supabase.channel('tier1-safety-checkins')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'safety_checkins' }, refreshPrivateFamilyData)
          .subscribe()
      )
    } catch {
      supabase = null
    }

    return () => {
      if (supabase) channels.forEach((channel) => supabase?.removeChannel(channel))
    }
  }, [refreshMissingPeople, refreshPrivateFamilyData])

  async function postFamilyAction(payload: Record<string, unknown>, successMessage: string) {
    setSubmitting(true)
    setMessage('')

    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before saving family safety information.')

      const response = await fetch('/api/family-safety', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Request failed')

      setMessage(successMessage)
      await Promise.all([fetchMissingPeople(), fetchPrivateFamilyData()])
      return true
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Request failed')
      return false
    } finally {
      setSubmitting(false)
    }
  }

  async function submitCheckin(status: 'safe' | 'needs_help') {
    await postFamilyAction({
      action: 'checkin',
      status,
      location: '',
      message: status === 'safe' ? 'I am safe.' : 'I need help.',
      sent_via: 'web',
    }, status === 'safe' ? 'Safety signal recorded.' : 'Distress check-in recorded.')
  }

  async function reportMissing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const ok = await postFamilyAction({
      action: 'report_missing',
      first_name: String(form.get('first_name') || ''),
      last_name: String(form.get('last_name') || ''),
      age: form.get('age') ? Number(form.get('age')) : null,
      gender: String(form.get('gender') || ''),
      description: String(form.get('description') || ''),
      last_seen_location: String(form.get('last_seen_location') || ''),
      photo_url: form.get('photo_url') ? String(form.get('photo_url')) : null,
    }, 'Missing person report submitted.')
    if (ok) event.currentTarget.reset()
  }

  async function addFamily(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const ok = await postFamilyAction({
      action: 'add_family',
      family_member_id: String(form.get('family_member_id') || ''),
      relation: String(form.get('relation') || ''),
    }, 'Family connection request saved.')
    if (ok) event.currentTarget.reset()
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold text-foreground">
            <Heart className="h-8 w-8 text-red-500" />
            {t('title')}
          </h1>
          <p className="text-muted-foreground">
            {t('description')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setTab('checkin')} variant={tab === 'checkin' ? 'default' : 'outline'}>{t('check_in_tab')}</Button>
          <Button onClick={() => setTab('missing')} variant={tab === 'missing' ? 'default' : 'outline'}>{t('missing_tab')}</Button>
          <Button onClick={() => setTab('family')} variant={tab === 'family' ? 'default' : 'outline'}>{t('family_tab')}</Button>
        </div>

        <ScreenReaderAnnouncer message={message} />
        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        {tab === 'checkin' && (
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <div className="space-y-4">
              <Card className="border-green-300 bg-green-50 p-6">
                <h2 className="mb-2 text-2xl font-bold text-green-950">{t('i_am_safe')}</h2>
                <p className="mb-4 text-sm text-green-900">{t('i_am_safe_desc')}</p>
                <Button className="w-full bg-green-700 hover:bg-green-800" disabled={submitting} onClick={() => submitCheckin('safe')}>
                  {t('send_safety_signal')}
                </Button>
              </Card>
              <Card className="border-orange-300 bg-orange-50 p-6">
                <h2 className="mb-2 text-2xl font-bold text-orange-950">{t('need_help')}</h2>
                <p className="mb-4 text-sm text-orange-900">{t('need_help_desc')}</p>
                <Button className="w-full bg-orange-700 hover:bg-orange-800" disabled={submitting} onClick={() => submitCheckin('needs_help')}>
                  {t('send_distress')}
                </Button>
              </Card>
            </div>

            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <ShieldAlert className="h-5 w-5" />
                {t('recent_checkins')}
              </h2>
              {checkins.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('sign_in_view')}</p>
              ) : (
                <div className="space-y-3">
                  {checkins.map((checkin) => (
                    <div key={checkin.id} className="rounded-md border p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold">{checkin.status.replace('_', ' ')}</p>
                        <span className="rounded-full bg-muted px-2 py-1 text-xs uppercase">{checkin.sent_via}</span>
                      </div>
                      {checkin.message && <p className="text-sm text-muted-foreground">{checkin.message}</p>}
                      <p className="mt-1 text-xs text-muted-foreground">{new Date(checkin.created_at).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'missing' && (
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <Users className="h-5 w-5" />
                {t('report_missing')}
              </h2>
              <form onSubmit={reportMissing} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="first_name">{t('first_name_label')}</Label>
                    <Input id="first_name" name="first_name" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="last_name">{t('last_name_label')}</Label>
                    <Input id="last_name" name="last_name" required />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="age">{t('age_label')}</Label>
                    <Input id="age" name="age" type="number" min="0" max="130" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="gender">{t('gender_label')}</Label>
                    <Input id="gender" name="gender" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="last_seen_location">{t('last_seen_label')}</Label>
                  <Input id="last_seen_location" name="last_seen_location" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="photo_url">{t('photo_url_label')}</Label>
                  <Input id="photo_url" name="photo_url" type="url" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">{t('desc_label')}</Label>
                  <Textarea id="description" name="description" />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>{t('submit_report')}</Button>
              </form>
            </Card>

            <div className="space-y-4">
              <Card className="p-4">
                <Label htmlFor="search" className="mb-2 flex items-center gap-2">
                  <Search className="h-4 w-4" />
                  {t('search_missing')}
                </Label>
                <Input id="search" value={query} onChange={(event) => setQuery(event.target.value)} />
              </Card>

              {loading ? (
                <Card className="p-8 text-center text-muted-foreground">{t('loading_reports')}</Card>
              ) : filteredMissing.length === 0 ? (
                <Card className="p-8 text-center text-muted-foreground">{t('no_matching')}</Card>
              ) : (
                <div className="grid gap-3">
                  {filteredMissing.map((person) => (
                    <Card key={person.id} className="p-4">
                      <h3 className="font-bold">{person.first_name} {person.last_name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {[person.age ? `${t('age_prefix')} ${person.age}` : null, person.gender, person.last_seen_location].filter(Boolean).join(' | ')}
                      </p>
                      {person.description && <p className="mt-2 text-sm">{person.description}</p>}
                      <p className="mt-2 text-xs text-muted-foreground">{t('reported_at')} {new Date(person.created_at).toLocaleString()}</p>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'family' && (
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">{t('add_family')}</h2>
              <form onSubmit={addFamily} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="family_member_id">{t('family_id_label')}</Label>
                  <Input id="family_member_id" name="family_member_id" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="relation">{t('relation_label')}</Label>
                  <Input id="relation" name="relation" required />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>{t('save_connection')}</Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">{t('your_network')}</h2>
              {family.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('sign_in_family')}</p>
              ) : (
                <div className="space-y-3">
                  {family.map((connection) => (
                    <div key={connection.id} className="rounded-md border p-3">
                      <p className="font-semibold">{connection.relation}</p>
                      <p className="text-sm text-muted-foreground">{t('member_id')} {connection.family_member_id}</p>
                      <p className="text-xs uppercase text-muted-foreground">{connection.status}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
