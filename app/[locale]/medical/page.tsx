'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { FilePlus2, KeyRound, Stethoscope } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createClient } from '@/lib/supabase/client'

type MedicalRecord = {
  id: string
  record_encrypted: boolean
  encryption_key_id?: string | null
  decrypted?: {
    blood_type?: string
    allergies?: string[]
    chronic_conditions?: string[]
    medications?: string[]
    emergency_contacts?: unknown
  } | null
}

type HistoryEvent = {
  id: string
  event_type: string
  event_date: string
  decrypted?: {
    description?: string
    provider_name?: string
    provider_location?: string
  } | null
}

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function splitList(value: FormDataEntryValue | null) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean)
}

export default function MedicalPage() {
  const t = useTranslations('medical')
  const common = useTranslations('common')
  const [record, setRecord] = useState<MedicalRecord | null>(null)
  const [history, setHistory] = useState<HistoryEvent[]>([])
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadRecord()
  }, [])

  async function loadRecord() {
    const token = await getAccessToken().catch(() => null)
    if (!token) return
    try {
      const response = await fetch('/api/medical?endpoint=records', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to load medical record')
      setRecord(data.records)
      if (data.records?.id) await loadHistory(data.records.id, token)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load medical record')
    }
  }

  async function loadHistory(recordId: string, token: string) {
    const response = await fetch(`/api/medical?endpoint=history&record_id=${recordId}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
    const data = await response.json()
    if (response.ok) setHistory(data.history || [])
  }

  async function createRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before saving medical records.')
      const form = new FormData(event.currentTarget)
      const response = await fetch('/api/medical', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: 'create_record',
          blood_type: String(form.get('blood_type') || ''),
          allergies: splitList(form.get('allergies')),
          chronic_conditions: splitList(form.get('chronic_conditions')),
          medications: splitList(form.get('medications')),
          emergency_contacts: { notes: String(form.get('emergency_contacts') || '') },
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to save record')
      event.currentTarget.reset()
      setMessage('Encrypted medical record saved.')
      await loadRecord()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to save record')
    } finally {
      setSubmitting(false)
    }
  }

  async function addHistory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!record) return
    setSubmitting(true)
    setMessage('')
    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before saving medical history.')
      const form = new FormData(event.currentTarget)
      const response = await fetch('/api/medical', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: 'add_history',
          record_id: record.id,
          event_type: String(form.get('event_type') || ''),
          event_date: form.get('event_date') ? new Date(String(form.get('event_date'))).toISOString() : null,
          description: String(form.get('description') || ''),
          provider_name: String(form.get('provider_name') || ''),
          provider_location: String(form.get('provider_location') || ''),
          documents: { notes: String(form.get('documents') || '') },
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to add history')
      event.currentTarget.reset()
      setMessage('Encrypted history event saved.')
      await loadRecord()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to add history')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold"><Stethoscope className="h-8 w-8 text-red-700" />Encrypted Medical Records</h1>
          <p className="text-muted-foreground">Sensitive medical details are encrypted before storage and only decrypted for the signed-in owner.</p>
        </div>
        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}
        <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><KeyRound className="h-5 w-5" />Medical profile</h2>
              <form onSubmit={createRecord} className="space-y-4">
                <div className="space-y-2"><Label htmlFor="blood_type">Blood type</Label><Input id="blood_type" name="blood_type" /></div>
                <div className="space-y-2"><Label htmlFor="allergies">Allergies</Label><Input id="allergies" name="allergies" placeholder="comma separated" /></div>
                <div className="space-y-2"><Label htmlFor="chronic_conditions">Chronic conditions</Label><Input id="chronic_conditions" name="chronic_conditions" /></div>
                <div className="space-y-2"><Label htmlFor="medications">Medications</Label><Input id="medications" name="medications" /></div>
                <div className="space-y-2"><Label htmlFor="emergency_contacts">Emergency contacts</Label><Textarea id="emergency_contacts" name="emergency_contacts" /></div>
                <Button type="submit" className="w-full" disabled={submitting}>Save Encrypted Record</Button>
              </form>
            </Card>
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><FilePlus2 className="h-5 w-5" />Add history</h2>
              <form onSubmit={addHistory} className="space-y-4">
                <div className="space-y-2"><Label htmlFor="event_type">Event type</Label><Input id="event_type" name="event_type" required /></div>
                <div className="space-y-2"><Label htmlFor="event_date">Event date</Label><Input id="event_date" name="event_date" type="datetime-local" /></div>
                <div className="space-y-2"><Label htmlFor="provider_name">Provider</Label><Input id="provider_name" name="provider_name" /></div>
                <div className="space-y-2"><Label htmlFor="provider_location">Provider location</Label><Input id="provider_location" name="provider_location" /></div>
                <div className="space-y-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" /></div>
                <div className="space-y-2"><Label htmlFor="documents">Document notes</Label><Textarea id="documents" name="documents" /></div>
                <Button type="submit" className="w-full" disabled={submitting || !record}>Add Encrypted Event</Button>
              </form>
            </Card>
          </div>
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">Current record</h2>
              {!record ? <p className="text-sm text-muted-foreground">Sign in and create a medical profile.</p> : (
                <div className="space-y-2 text-sm">
                  <p><strong>Encrypted:</strong> {record.record_encrypted ? 'yes' : 'no'}</p>
                  <p><strong>Key:</strong> {record.encryption_key_id || 'not set'}</p>
                  <p><strong>Blood type:</strong> {record.decrypted?.blood_type || 'not provided'}</p>
                  <p><strong>Allergies:</strong> {record.decrypted?.allergies?.join(', ') || 'none listed'}</p>
                  <p><strong>Conditions:</strong> {record.decrypted?.chronic_conditions?.join(', ') || 'none listed'}</p>
                  <p><strong>Medications:</strong> {record.decrypted?.medications?.join(', ') || 'none listed'}</p>
                </div>
              )}
            </Card>
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">Medical history</h2>
              {history.length === 0 ? <p className="text-sm text-muted-foreground">No history events recorded.</p> : (
                <div className="space-y-3">
                  {history.map((event) => (
                    <div key={event.id} className="rounded-md border p-3">
                      <p className="font-semibold">{event.event_type}</p>
                      <p className="text-sm text-muted-foreground">{event.decrypted?.provider_name} {event.decrypted?.provider_location}</p>
                      <p className="text-sm">{event.decrypted?.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
