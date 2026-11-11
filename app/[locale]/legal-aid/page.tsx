'use client'

import { FormEvent, useEffect, useState } from 'react'
import { FileText, Scale, UserPlus } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createClient } from '@/lib/supabase/client'
import { TranslatedText } from '@/components/translated-text'

type Lawyer = { id: string; user_id: string; specialization: string; languages_spoken: string[]; provides_pro_bono: boolean; hourly_rate?: number | null }
type Resource = { id: string; resource_type: string; title: string; content?: string | null; country_relevant?: string | null }

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function splitList(value: string | File | null) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean)
}

export default function LegalAidPage() {
  const [tab, setTab] = useState<'lawyers' | 'case' | 'register' | 'resources'>('lawyers')
  const [lawyers, setLawyers] = useState<Lawyer[]>([])
  const [resources, setResources] = useState<Resource[]>([])
  const [selectedLawyer, setSelectedLawyer] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function fetchData() {
    const [lawyerRes, resourceRes] = await Promise.all([
      fetch('/api/legal-aid?endpoint=lawyers', { cache: 'no-store' }),
      fetch('/api/legal-aid?endpoint=resources', { cache: 'no-store' }),
    ])
    const [lawyerData, resourceData] = await Promise.all([lawyerRes.json(), resourceRes.json()])
    return {
      lawyers: lawyerRes.ok ? lawyerData.lawyers || [] : undefined,
      resources: resourceRes.ok ? resourceData.resources || [] : undefined,
    }
  }

  async function loadData() {
    const data = await fetchData()
    if (data.lawyers) setLawyers(data.lawyers)
    if (data.resources) setResources(data.resources)
  }

  useEffect(() => {
    let active = true
    void fetchData().then((data) => {
      if (!active) return
      if (data.lawyers) setLawyers(data.lawyers)
      if (data.resources) setResources(data.resources)
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : 'Failed to load legal aid data')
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
      if (!token) throw new Error('Sign in before using legal aid services.')
      const response = await fetch('/api/legal-aid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Legal aid action failed')
      form?.reset()
      setMessage(success)
      await loadData()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Legal aid action failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function openCase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await post({
      action: 'open_case',
      lawyer_id: selectedLawyer,
      case_type: String(data.get('case_type') || ''),
      country_jurisdiction: String(data.get('country_jurisdiction') || ''),
      urgency_level: String(data.get('urgency_level') || 'medium'),
      description: String(data.get('description') || ''),
      documents_url: data.get('documents_url') ? String(data.get('documents_url')) : null,
    }, 'Legal case opened.', form)
  }

  async function registerLawyer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await post({
      action: 'register_lawyer',
      license_number: String(data.get('license_number') || ''),
      specialization: String(data.get('specialization') || ''),
      languages_spoken: splitList(data.get('languages_spoken')),
      provides_pro_bono: data.get('provides_pro_bono') === 'on',
      hourly_rate: data.get('hourly_rate') ? Number(data.get('hourly_rate')) : null,
    }, 'Lawyer profile submitted for verification.', form)
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold"><Scale className="h-8 w-8" /><TranslatedText messageKey="ui_text.text_704509b8f30b" /></h1>
          <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_3660fd0cfad5" /></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setTab('lawyers')} variant={tab === 'lawyers' ? 'default' : 'outline'}><TranslatedText messageKey="ui_text.text_be630c2d563d" /></Button>
          <Button onClick={() => setTab('case')} variant={tab === 'case' ? 'default' : 'outline'}><FileText className="mr-2 h-4 w-4" /><TranslatedText messageKey="ui_text.text_f1b6ebf31f85" /></Button>
          <Button onClick={() => setTab('register')} variant={tab === 'register' ? 'default' : 'outline'}><UserPlus className="mr-2 h-4 w-4" /><TranslatedText messageKey="ui_text.text_a200d599fc54" /></Button>
          <Button onClick={() => setTab('resources')} variant={tab === 'resources' ? 'default' : 'outline'}><TranslatedText messageKey="nav.resources" /></Button>
        </div>
        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}
        {tab === 'lawyers' && (
          <div className="grid gap-4 md:grid-cols-2">
            {lawyers.length === 0 ? <Card className="p-8 text-center text-muted-foreground"><TranslatedText messageKey="ui_text.text_8a546f839ada" /></Card> : lawyers.map((lawyer) => (
              <Card key={lawyer.id} className={`p-6 ${selectedLawyer === lawyer.user_id ? 'border-primary' : ''}`}>
                <h2 className="font-bold">{lawyer.specialization}</h2>
                <p className="text-sm text-muted-foreground">{lawyer.languages_spoken.join(', ') || 'en'}</p>
                <p className="mb-4 text-sm">{lawyer.provides_pro_bono ? 'Pro bono available' : lawyer.hourly_rate ? `$${lawyer.hourly_rate}/hr` : 'Rate not listed'}</p>
                <Button onClick={() => { setSelectedLawyer(lawyer.user_id); setTab('case') }}><TranslatedText messageKey="ui_text.text_8b80c4ac78c1" /></Button>
              </Card>
            ))}
          </div>
        )}
        {tab === 'case' && (
          <Card className="max-w-xl p-6">
            <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_3bd71970e5fc" /></h2>
            <form onSubmit={openCase} className="space-y-4">
              <div className="space-y-2"><Label htmlFor="case_type"><TranslatedText messageKey="ui_text.text_314ad59421c3" /></Label><Input id="case_type" name="case_type" required /></div>
              <div className="space-y-2"><Label htmlFor="country_jurisdiction"><TranslatedText messageKey="ui_text.text_047a8f4e2d44" /></Label><Input id="country_jurisdiction" name="country_jurisdiction" required /></div>
              <div className="space-y-2"><Label htmlFor="urgency_level"><TranslatedText messageKey="supply_hub.urgency_label" /></Label><Input id="urgency_level" name="urgency_level" defaultValue="medium" /></div>
              <div className="space-y-2"><Label htmlFor="documents_url"><TranslatedText messageKey="ui_text.text_96b4826eb9af" /></Label><Input id="documents_url" name="documents_url" type="url" /></div>
              <div className="space-y-2"><Label htmlFor="description"><TranslatedText messageKey="common.description" /></Label><Textarea id="description" name="description" required /></div>
              <Button type="submit" className="w-full" disabled={submitting}><TranslatedText messageKey="ui_text.text_f1b6ebf31f85" /></Button>
            </form>
          </Card>
        )}
        {tab === 'register' && (
          <Card className="max-w-xl p-6">
            <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_f1a7b61b7971" /></h2>
            <form onSubmit={registerLawyer} className="space-y-4">
              <div className="space-y-2"><Label htmlFor="license_number"><TranslatedText messageKey="ui_text.text_8691715ce25c" /></Label><Input id="license_number" name="license_number" required /></div>
              <div className="space-y-2"><Label htmlFor="specialization"><TranslatedText messageKey="ui_text.text_b0f090c0f44a" /></Label><Input id="specialization" name="specialization" required /></div>
              <div className="space-y-2"><Label htmlFor="languages_spoken"><TranslatedText messageKey="mentor.languages" /></Label><Input id="languages_spoken" name="languages_spoken" defaultValue="en" /></div>
              <div className="space-y-2"><Label htmlFor="hourly_rate"><TranslatedText messageKey="ui_text.text_cbe59c77027b" /></Label><Input id="hourly_rate" name="hourly_rate" type="number" min="0" /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="provides_pro_bono" /><TranslatedText messageKey="ui_text.text_6ff957d76277" /></label>
              <Button type="submit" className="w-full" disabled={submitting}><TranslatedText messageKey="ui_text.text_79bab69e2e58" /></Button>
            </form>
          </Card>
        )}
        {tab === 'resources' && (
          <div className="grid gap-4 md:grid-cols-2">
            {resources.length === 0 ? <Card className="p-8 text-center text-muted-foreground"><TranslatedText messageKey="ui_text.text_067aa05d4986" /></Card> : resources.map((resource) => (
              <Card key={resource.id} className="p-6">
                <p className="text-xs font-semibold uppercase text-primary">{resource.resource_type}</p>
                <h2 className="mb-2 font-bold">{resource.title}</h2>
                <p className="text-sm text-muted-foreground">{resource.country_relevant}</p>
                {resource.content && <p className="mt-3 text-sm">{resource.content}</p>}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
