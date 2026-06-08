'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Heart, MessageSquare, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createClient } from '@/lib/supabase/client'

type Therapist = { id: string; user_id: string; specializations: string[]; languages_spoken: string[]; provides_crisis_support: boolean }
type SupportGroup = { id: string; group_name: string; support_topic: string; language_codes: string[] }

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function splitList(value: FormDataEntryValue | null) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean)
}

export default function MentalHealthPage() {
  const t = useTranslations('mental_health')
  const common = useTranslations('common')
  const [tab, setTab] = useState<'therapists' | 'groups' | 'register'>('therapists')
  const [therapists, setTherapists] = useState<Therapist[]>([])
  const [groups, setGroups] = useState<SupportGroup[]>([])
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => { loadData() }, [])

  async function loadData() {
    const [therapistRes, groupRes] = await Promise.all([
      fetch('/api/mental-health?endpoint=therapists', { cache: 'no-store' }),
      fetch('/api/mental-health?endpoint=groups', { cache: 'no-store' }),
    ])
    const [therapistData, groupData] = await Promise.all([therapistRes.json(), groupRes.json()])
    if (therapistRes.ok) setTherapists(therapistData.therapists || [])
    if (groupRes.ok) setGroups(groupData.groups || [])
  }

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

  async function bookSession(therapist: Therapist) {
    const scheduled = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    await post({ action: 'book_session', therapist_id: therapist.user_id, session_type: therapist.provides_crisis_support ? 'crisis' : 'individual', scheduled_at: scheduled, duration_minutes: 60 }, 'Therapy session requested.')
  }

  async function joinGroup(groupId: string) {
    await post({ action: 'join_group', group_id: groupId }, 'Support group joined.')
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold"><Heart className="h-8 w-8 text-red-600" />Mental Health & Trauma Support</h1>
          <p className="text-muted-foreground">Verified therapists, peer groups, and crisis-support workflows.</p>
        </div>
        <Card className="border-red-200 bg-red-50 p-4 text-red-950"><strong>In immediate danger?</strong> Contact local emergency services first, then use crisis booking for follow-up support.</Card>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setTab('therapists')} variant={tab === 'therapists' ? 'default' : 'outline'}><MessageSquare className="mr-2 h-4 w-4" />Therapists</Button>
          <Button onClick={() => setTab('groups')} variant={tab === 'groups' ? 'default' : 'outline'}><Users className="mr-2 h-4 w-4" />Groups</Button>
          <Button onClick={() => setTab('register')} variant={tab === 'register' ? 'default' : 'outline'}>Register Provider</Button>
        </div>
        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}
        {tab === 'therapists' && (
          <div className="grid gap-4 md:grid-cols-2">
            {therapists.length === 0 ? <Card className="p-8 text-center text-muted-foreground">No verified therapists available.</Card> : therapists.map((therapist) => (
              <Card key={therapist.id} className="p-6">
                <h2 className="font-bold">Therapist</h2>
                <p className="text-sm text-muted-foreground">{therapist.specializations.join(', ') || 'General trauma support'}</p>
                <p className="mb-4 text-sm">Languages: {therapist.languages_spoken.join(', ') || 'en'}</p>
                <Button onClick={() => bookSession(therapist)} disabled={submitting}>Book Session</Button>
              </Card>
            ))}
          </div>
        )}
        {tab === 'groups' && (
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <div className="grid gap-4 md:grid-cols-2">
              {groups.length === 0 ? <Card className="p-8 text-center text-muted-foreground">No support groups available.</Card> : groups.map((group) => (
                <Card key={group.id} className="p-6">
                  <h2 className="font-bold">{group.group_name}</h2>
                  <p className="mb-4 text-sm text-muted-foreground">{group.support_topic} | {group.language_codes.join(', ')}</p>
                  <Button variant="outline" onClick={() => joinGroup(group.id)} disabled={submitting}>Join Group</Button>
                </Card>
              ))}
            </div>
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">Create support group</h2>
              <form onSubmit={createGroup} className="space-y-4">
                <div className="space-y-2"><Label htmlFor="group_name">Group name</Label><Input id="group_name" name="group_name" required /></div>
                <div className="space-y-2"><Label htmlFor="support_topic">Topic</Label><Input id="support_topic" name="support_topic" required /></div>
                <div className="space-y-2"><Label htmlFor="language_codes">Languages</Label><Input id="language_codes" name="language_codes" defaultValue="en" /></div>
                <div className="space-y-2"><Label htmlFor="schedule">Schedule</Label><Input id="schedule" name="schedule" /></div>
                <Button type="submit" className="w-full" disabled={submitting}>Create Group</Button>
              </form>
            </Card>
          </div>
        )}
        {tab === 'register' && (
          <Card className="max-w-xl p-6">
            <h2 className="mb-4 text-xl font-bold">Register therapist profile</h2>
            <form onSubmit={registerTherapist} className="space-y-4">
              <div className="space-y-2"><Label htmlFor="professional_credentials">Credentials</Label><Textarea id="professional_credentials" name="professional_credentials" required /></div>
              <div className="space-y-2"><Label htmlFor="specializations">Specializations</Label><Input id="specializations" name="specializations" placeholder="trauma, grief, PTSD" /></div>
              <div className="space-y-2"><Label htmlFor="languages_spoken">Languages</Label><Input id="languages_spoken" name="languages_spoken" defaultValue="en" /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="provides_crisis_support" /> Provides crisis support</label>
              <Button type="submit" className="w-full" disabled={submitting}>Submit for Verification</Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  )
}
