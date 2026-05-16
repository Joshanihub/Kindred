'use client'

import { FormEvent, useEffect, useState } from 'react'
import { FileText, Scale, UserPlus } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createClient } from '@/lib/supabase/client'

type Lawyer = { id: string; user_id: string; specialization: string; languages_spoken: string[]; provides_pro_bono: boolean; hourly_rate?: number | null }
type Resource = { id: string; resource_type: string; title: string; content?: string | null; country_relevant?: string | null }

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function splitList(value: FormDataEntryValue | null) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean)
}

export default function LegalAidPage() {
  const [tab, setTab] = useState<'lawyers' | 'case' | 'register' | 'resources'>('lawyers')
  const [lawyers, setLawyers] = useState<Lawyer[]>([])
  const [resources, setResources] = useState<Resource[]>([])
  const [selectedLawyer, setSelectedLawyer] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => { loadData() }, [])

  async function loadData() {
    const [lawyerRes, resourceRes] = await Promise.all([
      fetch('/api/legal-aid?endpoint=lawyers', { cache: 'no-store' }),
      fetch('/api/legal-aid?endpoint=resources', { cache: 'no-store' }),
    ])
    const [lawyerData, resourceData] = await Promise.all([lawyerRes.json(), resourceRes.json()])
    if (lawyerRes.ok) setLawyers(lawyerData.lawyers || [])
    if (resourceRes.ok) setResources(resourceData.resources || [])
  }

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
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold"><Scale className="h-8 w-8" />Legal Aid Services</h1>
          <p className="text-muted-foreground">Verified legal professionals, case intake, and legal resource records.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setTab('lawyers')} variant={tab === 'lawyers' ? 'default' : 'outline'}>Find Lawyer</Button>
          <Button onClick={() => setTab('case')} variant={tab === 'case' ? 'default' : 'outline'}><FileText className="mr-2 h-4 w-4" />Open Case</Button>
          <Button onClick={() => setTab('register')} variant={tab === 'register' ? 'default' : 'outline'}><UserPlus className="mr-2 h-4 w-4" />Register Lawyer</Button>
          <Button onClick={() => setTab('resources')} variant={tab === 'resources' ? 'default' : 'outline'}>Resources</Button>
        </div>
        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}
        {tab === 'lawyers' && (
          <div className="grid gap-4 md:grid-cols-2">
            {lawyers.length === 0 ? <Card className="p-8 text-center text-muted-foreground">No verified lawyers available.</Card> : lawyers.map((lawyer) => (
              <Card key={lawyer.id} className={`p-6 ${selectedLawyer === lawyer.user_id ? 'border-primary' : ''}`}>
                <h2 className="font-bold">{lawyer.specialization}</h2>
                <p className="text-sm text-muted-foreground">{lawyer.languages_spoken.join(', ') || 'en'}</p>
                <p className="mb-4 text-sm">{lawyer.provides_pro_bono ? 'Pro bono available' : lawyer.hourly_rate ? `$${lawyer.hourly_rate}/hr` : 'Rate not listed'}</p>
                <Button onClick={() => { setSelectedLawyer(lawyer.user_id); setTab('case') }}>Open Case With Lawyer</Button>
              </Card>
            ))}
          </div>
        )}
        {tab === 'case' && (
          <Card className="max-w-xl p-6">
            <h2 className="mb-4 text-xl font-bold">Open legal case</h2>
            <form onSubmit={openCase} className="space-y-4">
              <div className="space-y-2"><Label htmlFor="case_type">Case type</Label><Input id="case_type" name="case_type" required /></div>
              <div className="space-y-2"><Label htmlFor="country_jurisdiction">Country / jurisdiction</Label><Input id="country_jurisdiction" name="country_jurisdiction" required /></div>
              <div className="space-y-2"><Label htmlFor="urgency_level">Urgency</Label><Input id="urgency_level" name="urgency_level" defaultValue="medium" /></div>
              <div className="space-y-2"><Label htmlFor="documents_url">Documents URL</Label><Input id="documents_url" name="documents_url" type="url" /></div>
              <div className="space-y-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" required /></div>
              <Button type="submit" className="w-full" disabled={submitting}>Open Case</Button>
            </form>
          </Card>
        )}
        {tab === 'register' && (
          <Card className="max-w-xl p-6">
            <h2 className="mb-4 text-xl font-bold">Register legal professional</h2>
            <form onSubmit={registerLawyer} className="space-y-4">
              <div className="space-y-2"><Label htmlFor="license_number">License number</Label><Input id="license_number" name="license_number" required /></div>
              <div className="space-y-2"><Label htmlFor="specialization">Specialization</Label><Input id="specialization" name="specialization" required /></div>
              <div className="space-y-2"><Label htmlFor="languages_spoken">Languages</Label><Input id="languages_spoken" name="languages_spoken" defaultValue="en" /></div>
              <div className="space-y-2"><Label htmlFor="hourly_rate">Hourly rate</Label><Input id="hourly_rate" name="hourly_rate" type="number" min="0" /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="provides_pro_bono" /> Provides pro bono support</label>
              <Button type="submit" className="w-full" disabled={submitting}>Submit for Verification</Button>
            </form>
          </Card>
        )}
        {tab === 'resources' && (
          <div className="grid gap-4 md:grid-cols-2">
            {resources.length === 0 ? <Card className="p-8 text-center text-muted-foreground">No legal resources published yet.</Card> : resources.map((resource) => (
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
