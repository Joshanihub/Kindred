'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { FileText, Languages, Send, UserCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'
import { postJsonWithOfflineQueue } from '@/lib/offline-actions'

type TranslationRequest = {
  id: string
  document_type: string
  source_language: string
  target_language: string
  document_url?: string | null
  document_content?: string | null
  is_urgent: boolean
  status: string
  created_at: string
}

type Translator = {
  id: string
  user_id: string
  languages: string[]
  expertise_areas: string[]
  verified: boolean
  availability_status: string
}

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function splitList(value: FormDataEntryValue | null) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function TranslationsPage() {
  const t = useTranslations('translations')
  const [tab, setTab] = useState<'request' | 'volunteer' | 'queue'>('request')
  const [requests, setRequests] = useState<TranslationRequest[]>([])
  const [myRequests, setMyRequests] = useState<TranslationRequest[]>([])
  const [translators, setTranslators] = useState<Translator[]>([])
  const [selectedRequest, setSelectedRequest] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadTranslationData()
  }, [])

  async function loadTranslationData() {
    try {
      const [requestsResponse, translatorsResponse] = await Promise.all([
        fetch('/api/translations?endpoint=requests', { cache: 'no-store' }),
        fetch('/api/translations?endpoint=translators', { cache: 'no-store' }),
      ])
      const [requestsData, translatorsData] = await Promise.all([
        requestsResponse.json(),
        translatorsResponse.json(),
      ])

      if (requestsResponse.ok) setRequests(requestsData.requests || [])
      if (translatorsResponse.ok) setTranslators(translatorsData.translators || [])

      const token = await getAccessToken()
      if (token) {
        const mineResponse = await fetch('/api/translations?endpoint=mine', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        })
        const mineData = await mineResponse.json()
        if (mineResponse.ok) setMyRequests(mineData.requests || [])
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load translation data')
    }
  }

  async function submitAction(payload: Record<string, unknown>, success: string, form?: HTMLFormElement) {
    setSubmitting(true)
    setMessage('')

    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before using document translation.')

      const result = await postJsonWithOfflineQueue('/api/translations', payload, token)
      if (result.queued) {
        setMessage('You are offline. This translation action was queued and will sync automatically.')
        form?.reset()
        return
      }
      if (!result.response?.ok) throw new Error(result.data.error || 'Translation action failed')

      setMessage(success)
      form?.reset()
      setSelectedRequest('')
      await loadTranslationData()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Translation action failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function requestTranslation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await submitAction({
      action: 'request_translation',
      document_type: String(data.get('document_type') || ''),
      source_language: String(data.get('source_language') || ''),
      target_language: String(data.get('target_language') || ''),
      document_url: data.get('document_url') ? String(data.get('document_url')) : null,
      document_content: String(data.get('document_content') || ''),
      is_urgent: data.get('is_urgent') === 'on',
    }, 'Translation request submitted.', form)
  }

  async function registerTranslator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await submitAction({
      action: 'register_translator',
      languages: splitList(data.get('languages')),
      expertise_areas: splitList(data.get('expertise_areas')),
    }, 'Translator profile registered.', form)
  }

  async function completeTranslation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await submitAction({
      action: 'complete_translation',
      request_id: selectedRequest,
      translated_content: String(data.get('translated_content') || ''),
    }, 'Translated document submitted.', form)
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold text-foreground">
            <Languages className="h-8 w-8 text-blue-600" />
            Document Translation
          </h1>
          <p className="text-muted-foreground">
            Request urgent document translation and coordinate volunteer translators with auditable records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setTab('request')} variant={tab === 'request' ? 'default' : 'outline'}>Request Translation</Button>
          <Button onClick={() => setTab('volunteer')} variant={tab === 'volunteer' ? 'default' : 'outline'}>Volunteer</Button>
          <Button onClick={() => setTab('queue')} variant={tab === 'queue' ? 'default' : 'outline'}>Open Queue</Button>
        </div>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        {tab === 'request' && (
          <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <FileText className="h-5 w-5" />
                New translation request
              </h2>
              <form onSubmit={requestTranslation} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="document_type">Document type</Label>
                  <Input id="document_type" name="document_type" required placeholder="medical, legal, ID, school record" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="source_language">From</Label>
                    <Input id="source_language" name="source_language" required placeholder="ar" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="target_language">To</Label>
                    <Input id="target_language" name="target_language" required placeholder="en" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="document_url">Document URL</Label>
                  <Input id="document_url" name="document_url" type="url" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="document_content">Document text</Label>
                  <Textarea id="document_content" name="document_content" rows={7} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="is_urgent" />
                  Urgent humanitarian need
                </label>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">My requests</h2>
              {myRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sign in to view your translation requests.</p>
              ) : (
                <div className="space-y-3">
                  {myRequests.map((request) => (
                    <div key={request.id} className="rounded-md border p-3">
                      <p className="font-semibold">{request.document_type}</p>
                      <p className="text-sm text-muted-foreground">{request.source_language} to {request.target_language}</p>
                      <p className="text-xs uppercase text-muted-foreground">{request.status}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'volunteer' && (
          <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <UserCheck className="h-5 w-5" />
                Translator profile
              </h2>
              <form onSubmit={registerTranslator} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="languages">Languages</Label>
                  <Input id="languages" name="languages" required placeholder="Arabic, English, French" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="expertise_areas">Expertise</Label>
                  <Input id="expertise_areas" name="expertise_areas" placeholder="medical, legal, asylum" />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>Register as Translator</Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">Available translators</h2>
              {translators.length === 0 ? (
                <p className="text-sm text-muted-foreground">No volunteer translators registered yet.</p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {translators.map((translator) => (
                    <div key={translator.id} className="rounded-md border p-3">
                      <p className="font-semibold">{translator.languages.join(', ')}</p>
                      <p className="text-sm text-muted-foreground">{translator.expertise_areas.join(', ') || 'General translation'}</p>
                      <p className="text-xs uppercase text-muted-foreground">{translator.verified ? 'verified' : translator.availability_status}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'queue' && (
          <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">Pending requests</h2>
              {requests.length === 0 ? (
                <p className="text-sm text-muted-foreground">No pending translation requests.</p>
              ) : (
                <div className="grid gap-3">
                  {requests.map((request) => (
                    <button
                      key={request.id}
                      onClick={() => setSelectedRequest(request.id)}
                      className={`rounded-md border p-3 text-left hover:bg-muted ${selectedRequest === request.id ? 'border-primary bg-primary/5' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold">{request.document_type}</p>
                        {request.is_urgent && <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-bold text-red-900">Urgent</span>}
                      </div>
                      <p className="text-sm text-muted-foreground">{request.source_language} to {request.target_language}</p>
                      {request.document_content && <p className="mt-2 line-clamp-2 text-sm">{request.document_content}</p>}
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <Send className="h-5 w-5" />
                Submit translation
              </h2>
              <form onSubmit={completeTranslation} className="space-y-4">
                <div className="space-y-2">
                  <Label>Selected request</Label>
                  <Select value={selectedRequest} onValueChange={setSelectedRequest}>
                    <SelectTrigger><SelectValue placeholder="Choose request" /></SelectTrigger>
                    <SelectContent>
                      {requests.map((request) => (
                        <SelectItem key={request.id} value={request.id}>
                          {request.document_type}: {request.source_language} to {request.target_language}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="translated_content">Translated content</Label>
                  <Textarea id="translated_content" name="translated_content" rows={10} required />
                </div>
                <Button type="submit" className="w-full" disabled={submitting || !selectedRequest}>
                  Submit Translation
                </Button>
              </form>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
