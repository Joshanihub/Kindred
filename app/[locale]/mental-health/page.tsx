'use client'

import { FormEvent, useEffect, useState } from 'react'
import { Heart, MessageSquare, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createClient } from '@/lib/supabase/client'
import { TranslatedText } from '@/components/translated-text'

type Therapist = { id: string; user_id: string; specializations: string[]; languages_spoken: string[]; provides_crisis_support: boolean }
type SupportGroup = { id: string; group_name: string; support_topic: string; language_codes: string[] }

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function splitList(value: string | File | null) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean)
}

export default function MentalHealthPage() {
  const [tab, setTab] = useState<'therapists' | 'groups' | 'register'>('therapists')
  const [therapists, setTherapists] = useState<Therapist[]>([])
  const [groups, setGroups] = useState<SupportGroup[]>([])
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function fetchData() {
    const [therapistRes, groupRes] = await Promise.all([
      fetch('/api/mental-health?endpoint=therapists', { cache: 'no-store' }),
      fetch('/api/mental-health?endpoint=groups', { cache: 'no-store' }),
    ])
    const [therapistData, groupData] = await Promise.all([therapistRes.json(), groupRes.json()])
    return {
      therapists: therapistRes.ok ? therapistData.therapists || [] : undefined,
      groups: groupRes.ok ? groupData.groups || [] : undefined,
    }
  }

  async function loadData() {
    const data = await fetchData()
    if (data.therapists) setTherapists(data.therapists)
    if (data.groups) setGroups(data.groups)
  }

  useEffect(() => {
    let active = true
    void fetchData().then((data) => {
      if (!active) return
      if (data.therapists) setTherapists(data.therapists)
      if (data.groups) setGroups(data.groups)
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : 'Failed to load mental health data')
    })
    return () => {
      active = false
    }
  }, [])

  async function post(payload: Record<string, unknown>, success: string, form?: HTMLFormElement) {
    setSubmitting(true)
    setMessage('')
    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before using mental health services.')
      const response = await fetch('/api/mental-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Mental health action failed')
      form?.reset()
      setMessage(success)
      await loadData()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Mental health action failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function registerTherapist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await post({
      action: 'register_therapist',
      professional_credentials: String(data.get('professional_credentials') || ''),
      specializations: splitList(data.get('specializations')),
      languages_spoken: splitList(data.get('languages_spoken')),
      provides_crisis_support: data.get('provides_crisis_support') === 'on',
    }, 'Therapist profile submitted for verification.', form)
  }

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await post({
      action: 'create_group',
      group_name: String(data.get('group_name') || ''),
      support_topic: String(data.get('support_topic') || ''),
      language_codes: splitList(data.get('language_codes')),
      meeting_schedule_json: { details: String(data.get('schedule') || '') },
    }, 'Support group created.', form)
  }

  async function bookSession(therapist: Therapist, scheduledAt: string) {
    await post({ action: 'book_session', therapist_id: therapist.user_id, session_type: therapist.provides_crisis_support ? 'crisis' : 'individual', scheduled_at: scheduledAt, duration_minutes: 60 }, 'Therapy session requested.')
  }

  async function joinGroup(groupId: string) {
    await post({ action: 'join_group', group_id: groupId }, 'Support group joined.')
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold"><Heart className="h-8 w-8 text-red-600" /><TranslatedText messageKey="ui_text.text_2e8f134db249" /></h1>
          <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_d651dc61643d" /></p>
        </div>
        <Card className="border-red-200 bg-red-50 p-4 text-red-950"><strong><TranslatedText messageKey="ui_text.text_2c41dfe4a064" /></strong><TranslatedText messageKey="ui_text.text_933f3da5c786" /></Card>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setTab('therapists')} variant={tab === 'therapists' ? 'default' : 'outline'}><MessageSquare className="mr-2 h-4 w-4" /><TranslatedText messageKey="ui_text.text_f312c5ab0554" /></Button>
          <Button onClick={() => setTab('groups')} variant={tab === 'groups' ? 'default' : 'outline'}><Users className="mr-2 h-4 w-4" /><TranslatedText messageKey="ui_text.text_ae9629f4ebb8" /></Button>
          <Button onClick={() => setTab('register')} variant={tab === 'register' ? 'default' : 'outline'}><TranslatedText messageKey="ui_text.text_0e9f53459a66" /></Button>
        </div>
        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}
        {tab === 'therapists' && (
          <div className="grid gap-4 md:grid-cols-2">
            {therapists.length === 0 ? <Card className="p-8 text-center text-muted-foreground"><TranslatedText messageKey="ui_text.text_a1354989b2ce" /></Card> : therapists.map((therapist) => (
              <Card key={therapist.id} className="p-6">
                <h2 className="font-bold"><TranslatedText messageKey="ui_text.text_16c744cc5427" /></h2>
                <p className="text-sm text-muted-foreground">{therapist.specializations.join(', ') || 'General trauma support'}</p>
                <p className="mb-4 text-sm"><TranslatedText messageKey="ui_text.text_a376b499edd5" />{therapist.languages_spoken.join(', ') || 'en'}</p>
                <Button
                  onClick={() => {
                    const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
                    void bookSession(therapist, scheduledAt)
                  }}
                  disabled={submitting}
                ><TranslatedText messageKey="ui_text.text_9aabe9a98cef" /></Button>
              </Card>
            ))}
          </div>
        )}
        {tab === 'groups' && (
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <div className="grid gap-4 md:grid-cols-2">
              {groups.length === 0 ? <Card className="p-8 text-center text-muted-foreground"><TranslatedText messageKey="ui_text.text_7cc8ff3e5b1c" /></Card> : groups.map((group) => (
                <Card key={group.id} className="p-6">
                  <h2 className="font-bold">{group.group_name}</h2>
                  <p className="mb-4 text-sm text-muted-foreground">{group.support_topic}<TranslatedText messageKey="ui_text.text_5adbc2b8c5c1" />{group.language_codes.join(', ')}</p>
                  <Button variant="outline" onClick={() => joinGroup(group.id)} disabled={submitting}><TranslatedText messageKey="community.join_group" /></Button>
                </Card>
              ))}
            </div>
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_4441cbeb644b" /></h2>
              <form onSubmit={createGroup} className="space-y-4">
                <div className="space-y-2"><Label htmlFor="group_name"><TranslatedText messageKey="ui_text.text_ebb7e14b1c9c" /></Label><Input id="group_name" name="group_name" required /></div>
                <div className="space-y-2"><Label htmlFor="support_topic"><TranslatedText messageKey="ui_text.text_7e13bd176f89" /></Label><Input id="support_topic" name="support_topic" required /></div>
                <div className="space-y-2"><Label htmlFor="language_codes"><TranslatedText messageKey="mentor.languages" /></Label><Input id="language_codes" name="language_codes" defaultValue="en" /></div>
                <div className="space-y-2"><Label htmlFor="schedule"><TranslatedText messageKey="ui_text.text_0a8adac9d6d5" /></Label><Input id="schedule" name="schedule" /></div>
                <Button type="submit" className="w-full" disabled={submitting}><TranslatedText messageKey="community.create_group" /></Button>
              </form>
            </Card>
          </div>
        )}
        {tab === 'register' && (
          <Card className="max-w-xl p-6">
            <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_22d570d12fa1" /></h2>
            <form onSubmit={registerTherapist} className="space-y-4">
              <div className="space-y-2"><Label htmlFor="professional_credentials"><TranslatedText messageKey="ui_text.text_dd097a229701" /></Label><Textarea id="professional_credentials" name="professional_credentials" required /></div>
              <div className="space-y-2"><Label htmlFor="specializations"><TranslatedText messageKey="mental_health.specializations" /></Label><Input id="specializations" name="specializations" placeholder="trauma, grief, PTSD" /></div>
              <div className="space-y-2"><Label htmlFor="languages_spoken"><TranslatedText messageKey="mentor.languages" /></Label><Input id="languages_spoken" name="languages_spoken" defaultValue="en" /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="provides_crisis_support" /><TranslatedText messageKey="ui_text.text_1e4b4c0235f9" /></label>
              <Button type="submit" className="w-full" disabled={submitting}><TranslatedText messageKey="ui_text.text_79bab69e2e58" /></Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  )
}
