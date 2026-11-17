'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import { FileText, Languages, Send, UserCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TranslatedText } from '@/components/translated-text'

type TranslationRequest = {
  id: string
  document_type: string
  source_language: string
  target_language: string
  is_urgent: boolean
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
  created_at: string
  assigned_to_me?: boolean
}

type Translator = {
  id: string
  languages: string[]
  expertise_areas: string[]
  availability_status: string
}

type TranslationDocument = {
  document_url: string | null
  document_content: string | null
}

function splitList(value: string | File | null) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function TranslationsPage() {
  const [tab, setTab] = useState<'request' | 'volunteer' | 'queue'>('request')
  const [requests, setRequests] = useState<TranslationRequest[]>([])
  const [myRequests, setMyRequests] = useState<TranslationRequest[]>([])
  const [translators, setTranslators] = useState<Translator[]>([])
  const [selectedRequest, setSelectedRequest] = useState('')
  const [selectedDocument, setSelectedDocument] = useState<TranslationDocument | null>(null)
  const [selectedResult, setSelectedResult] = useState<{ requestId: string; content: string } | null>(null)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fetchTranslationData = useCallback(async () => {
    const [requestsResponse, translatorsResponse, mineResponse] = await Promise.all([
      fetch('/api/translations?endpoint=requests', { cache: 'no-store' }),
      fetch('/api/translations?endpoint=translators', { cache: 'no-store' }),
      fetch('/api/translations?endpoint=mine', { cache: 'no-store' }),
    ])
    const [requestsData, translatorsData, mineData] = await Promise.all([
      requestsResponse.json(),
      translatorsResponse.json(),
      mineResponse.json(),
    ])
    return {
      requests: requestsResponse.ok ? requestsData.requests || [] : [],
      translators: translatorsResponse.ok ? translatorsData.translators || [] : [],
      myRequests: mineResponse.ok ? mineData.requests || [] : [],
      queueError: requestsResponse.status === 403 ? requestsData.error : undefined,
      authError: [requestsResponse, translatorsResponse, mineResponse].some(
        (response) => response.status === 401,
      ),
    }
  }, [])

  const loadTranslationData = useCallback(async () => {
    const data = await fetchTranslationData()
    setRequests(data.requests)
    setTranslators(data.translators)
    setMyRequests(data.myRequests)
    if (data.authError) setMessage('Sign in to use document translation.')
    else if (data.queueError) setMessage(data.queueError)
  }, [fetchTranslationData])

  useEffect(() => {
    let active = true
    void fetchTranslationData().then((data) => {
      if (!active) return
      setRequests(data.requests)
      setTranslators(data.translators)
      setMyRequests(data.myRequests)
      if (data.authError) setMessage('Sign in to use document translation.')
      else if (data.queueError) setMessage(data.queueError)
    }).catch((error: unknown) => {
      if (active) {
        setMessage(error instanceof Error ? error.message : 'Failed to load translation data')
      }
    })
    return () => {
      active = false
    }
  }, [fetchTranslationData])

  async function submitAction(payload: Record<string, unknown>, success: string, form?: HTMLFormElement) {
    setSubmitting(true)
    setMessage('')

    try {
      const response = await fetch('/api/translations', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Translation action failed')

      setMessage(success)
      form?.reset()
      setSelectedRequest('')
      setSelectedDocument(null)
      await loadTranslationData()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Translation action failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function loadSourceDocument(requestId: string) {
    const response = await fetch(
      `/api/translations?endpoint=document&id=${encodeURIComponent(requestId)}`,
      { cache: 'no-store', credentials: 'same-origin' },
    )
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Unable to load source document.')
    setSelectedDocument(result.document)
  }

  async function selectRequest(request: TranslationRequest) {
    setSelectedRequest(request.id)
    setSelectedDocument(null)
    if (request.status === 'in_progress' && request.assigned_to_me) {
      try {
        await loadSourceDocument(request.id)
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Unable to load source document.')
      }
    }
  }

  async function claimSelectedRequest() {
    if (!selectedRequest) return
    setSubmitting(true)
    setMessage('')
    try {
      const response = await fetch('/api/translations', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'claim_translation', request_id: selectedRequest }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to claim translation request.')
      await loadSourceDocument(selectedRequest)
      setMessage('Request claimed. The source document is now available.')
      await loadTranslationData()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to claim translation request.')
    } finally {
      setSubmitting(false)
    }
  }

  async function loadTranslationResult(requestId: string) {
    setMessage('')
    try {
      const response = await fetch(
        `/api/translations?endpoint=result&id=${encodeURIComponent(requestId)}`,
        { cache: 'no-store', credentials: 'same-origin' },
      )
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to load translation.')
      setSelectedResult({ requestId, content: result.translated_content })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to load translation.')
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

  const selectedQueueRequest = requests.find((request) => request.id === selectedRequest)

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold text-foreground">
            <Languages className="h-8 w-8 text-blue-600" /><TranslatedText messageKey="ui_text.text_054d1bf143b2" /></h1>
          <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_9225d4868162" /></p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setTab('request')} variant={tab === 'request' ? 'default' : 'outline'}><TranslatedText messageKey="translations.request_translation" /></Button>
          <Button onClick={() => setTab('volunteer')} variant={tab === 'volunteer' ? 'default' : 'outline'}><TranslatedText messageKey="nav.volunteer" /></Button>
          <Button onClick={() => setTab('queue')} variant={tab === 'queue' ? 'default' : 'outline'}><TranslatedText messageKey="ui_text.text_876d1a63912a" /></Button>
        </div>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        {tab === 'request' && (
          <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <FileText className="h-5 w-5" /><TranslatedText messageKey="ui_text.text_8d0ec9f91db0" /></h2>
              <form onSubmit={requestTranslation} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="document_type"><TranslatedText messageKey="ui_text.text_300b6ef0cdd8" /></Label>
                  <Input id="document_type" name="document_type" required placeholder="medical, legal, ID, school record" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="source_language"><TranslatedText messageKey="ui_text.text_3f66052a107e" /></Label>
                    <Input id="source_language" name="source_language" required placeholder="ar" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="target_language"><TranslatedText messageKey="ui_text.text_ae79ea1e9c63" /></Label>
                    <Input id="target_language" name="target_language" required placeholder="en" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="document_url"><TranslatedText messageKey="ui_text.text_9fe32f22aa6e" /></Label>
                  <Input id="document_url" name="document_url" type="url" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="document_content"><TranslatedText messageKey="ui_text.text_c3d9dd793b78" /></Label>
                  <Textarea id="document_content" name="document_content" rows={7} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="is_urgent" /><TranslatedText messageKey="ui_text.text_be8f71af43f2" /></label>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_f6d188f91be9" /></h2>
              {myRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_4f1a3125d434" /></p>
              ) : (
                <div className="space-y-3">
                  {myRequests.map((request) => (
                    <div key={request.id} className="rounded-md border p-3">
                      <p className="font-semibold">{request.document_type}</p>
                      <p className="text-sm text-muted-foreground">{request.source_language}<TranslatedText messageKey="ui_text.text_3a59c4ee70a9" />{request.target_language}</p>
                      <p className="text-xs uppercase text-muted-foreground">{request.status}</p>
                      {request.status === 'completed' && (
                        <Button
                          type="button"
                          variant="outline"
                          className="mt-2"
                          onClick={() => void loadTranslationResult(request.id)}
                        >
                          <TranslatedText messageKey="common.open" />
                        </Button>
                      )}
                      {selectedResult?.requestId === request.id && (
                        <p className="mt-2 whitespace-pre-wrap text-sm">{selectedResult.content}</p>
                      )}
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
                <UserCheck className="h-5 w-5" /><TranslatedText messageKey="ui_text.text_9d0805749413" /></h2>
              <form onSubmit={registerTranslator} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="languages"><TranslatedText messageKey="mentor.languages" /></Label>
                  <Input id="languages" name="languages" required placeholder="Arabic, English, French" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="expertise_areas"><TranslatedText messageKey="mentor.expertise" /></Label>
                  <Input id="expertise_areas" name="expertise_areas" placeholder="medical, legal, asylum" />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}><TranslatedText messageKey="ui_text.text_d5925d2cdea0" /></Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_0c5bac5236cd" /></h2>
              {translators.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_83c1e9b09905" /></p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {translators.map((translator) => (
                    <div key={translator.id} className="rounded-md border p-3">
                      <p className="font-semibold">{translator.languages.join(', ')}</p>
                      <p className="text-sm text-muted-foreground">{translator.expertise_areas.join(', ') || 'General translation'}</p>
                      <p className="text-xs uppercase text-muted-foreground">{translator.availability_status}</p>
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
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_d1aea1a0ce3d" /></h2>
              {requests.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_8135183c8424" /></p>
              ) : (
                <div className="grid gap-3">
                  {requests.map((request) => (
                    <button
                      key={request.id}
                      type="button"
                      onClick={() => void selectRequest(request)}
                      className={`rounded-md border p-3 text-left hover:bg-muted ${selectedRequest === request.id ? 'border-primary bg-primary/5' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold">{request.document_type}</p>
                        {request.is_urgent && <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-bold text-red-900"><TranslatedText messageKey="ui_text.text_ecb26f46e394" /></span>}
                      </div>
                      <p className="text-sm text-muted-foreground">{request.source_language}<TranslatedText messageKey="ui_text.text_3a59c4ee70a9" />{request.target_language}</p>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <Send className="h-5 w-5" /><TranslatedText messageKey="ui_text.text_26d1f88262a3" /></h2>
              <form onSubmit={completeTranslation} className="space-y-4">
                <div className="space-y-2">
                  <Label><TranslatedText messageKey="ui_text.text_e75f97be067b" /></Label>
                  <Select
                    value={selectedRequest}
                    onValueChange={(requestId) => {
                      const request = requests.find((item) => item.id === requestId)
                      if (request) void selectRequest(request)
                    }}
                  >
                    <SelectTrigger><SelectValue placeholder="Choose request" /></SelectTrigger>
                    <SelectContent>
                      {requests.map((request) => (
                        <SelectItem key={request.id} value={request.id}>
                          {request.document_type}<TranslatedText messageKey="ui_text.text_ceca32e90472" />{request.source_language}<TranslatedText messageKey="ui_text.text_3a59c4ee70a9" />{request.target_language}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {selectedQueueRequest?.status === 'pending' && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={submitting}
                    onClick={() => void claimSelectedRequest()}
                  >
                    <TranslatedText messageKey="translations.apply_for_request" />
                  </Button>
                )}
                {selectedDocument && (
                  <div className="space-y-2 rounded-md border p-3">
                    <p className="text-sm font-semibold"><TranslatedText messageKey="translations.content_to_translate" /></p>
                    {selectedDocument.document_url && (
                      <a
                        className="text-sm text-primary underline"
                        href={selectedDocument.document_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <TranslatedText messageKey="common.open" />
                      </a>
                    )}
                    {selectedDocument.document_content && (
                      <p className="whitespace-pre-wrap text-sm">{selectedDocument.document_content}</p>
                    )}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="translated_content"><TranslatedText messageKey="ui_text.text_5c8ad45d844e" /></Label>
                  <Textarea id="translated_content" name="translated_content" rows={10} required />
                </div>
                <Button type="submit" className="w-full" disabled={submitting || !selectedRequest || !selectedDocument}><TranslatedText messageKey="translations.submit_translation" /></Button>
              </form>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
