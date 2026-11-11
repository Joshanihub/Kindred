'use client'

import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Briefcase, DollarSign, TrendingUp, Users, Wrench } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'
import { postJsonWithOfflineQueue } from '@/lib/offline-actions'
import { TranslatedText } from '@/components/translated-text'

type Business = {
  id: string
  business_name: string
  business_type: string
  description?: string | null
  location?: string | null
  status: string
  created_at: string
}

type Mentor = {
  id: string
  user_id: string
  expertise_areas: string[]
  successful_businesses?: number | null
  mentees_count: number
  availability_hours: number
}

type Equipment = {
  id: string
  equipment_type: string
  item_name: string
  description?: string | null
  quantity_available: number
  condition?: string | null
  borrow_duration_days: number
}

type EquipmentLoan = {
  id: string
  equipment_id: string
  borrowed_date: string
  equipment?: Equipment
}

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function splitList(value: string | File | null) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function LivelihoodPage() {
  const [tab, setTab] = useState<'business' | 'microfinance' | 'mentors' | 'equipment'>('business')
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [myBusinesses, setMyBusinesses] = useState<Business[]>([])
  const [mentors, setMentors] = useState<Mentor[]>([])
  const [equipment, setEquipment] = useState<Equipment[]>([])
  const [equipmentLoans, setEquipmentLoans] = useState<EquipmentLoan[]>([])
  const [selectedBusiness, setSelectedBusiness] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const stats = useMemo(() => ({
    businesses: businesses.length,
    mentors: mentors.length,
    equipment: equipment.reduce((sum, item) => sum + (item.quantity_available || 0), 0),
    myBusinesses: myBusinesses.length,
  }), [businesses, equipment, mentors, myBusinesses])

  async function fetchLivelihoodData() {
      const [businessResponse, mentorResponse, equipmentResponse] = await Promise.all([
        fetch('/api/livelihood?endpoint=businesses', { cache: 'no-store' }),
        fetch('/api/livelihood?endpoint=mentors', { cache: 'no-store' }),
        fetch('/api/livelihood?endpoint=equipment', { cache: 'no-store' }),
      ])
      const [businessData, mentorData, equipmentData] = await Promise.all([
        businessResponse.json(),
        mentorResponse.json(),
        equipmentResponse.json(),
      ])

      let myBusinessesData: Business[] | undefined
      let equipmentLoansData: EquipmentLoan[] | undefined

      const token = await getAccessToken()
      if (token) {
        const mineResponse = await fetch('/api/livelihood?endpoint=mine', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        })
        const mineData = await mineResponse.json()
        if (mineResponse.ok) {
          myBusinessesData = mineData.businesses || []
          equipmentLoansData = mineData.equipment_loans || []
        }
      }
      return {
        businesses: businessResponse.ok ? businessData.businesses || [] : undefined,
        mentors: mentorResponse.ok ? mentorData.mentors || [] : undefined,
        equipment: equipmentResponse.ok ? equipmentData.equipment || [] : undefined,
        myBusinesses: myBusinessesData,
        equipmentLoans: equipmentLoansData,
      }
  }

  async function loadLivelihoodData() {
    setLoading(true)
    try {
      const data = await fetchLivelihoodData()
      if (data.businesses) setBusinesses(data.businesses)
      if (data.mentors) setMentors(data.mentors)
      if (data.equipment) setEquipment(data.equipment)
      if (data.myBusinesses) {
        setMyBusinesses(data.myBusinesses)
        setSelectedBusiness(data.myBusinesses[0]?.id || '')
      }
      if (data.equipmentLoans) setEquipmentLoans(data.equipmentLoans)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load livelihood data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    void fetchLivelihoodData().then((data) => {
      if (!active) return
      if (data.businesses) setBusinesses(data.businesses)
      if (data.mentors) setMentors(data.mentors)
      if (data.equipment) setEquipment(data.equipment)
      if (data.myBusinesses) {
        setMyBusinesses(data.myBusinesses)
        setSelectedBusiness(data.myBusinesses[0]?.id || '')
      }
      if (data.equipmentLoans) setEquipmentLoans(data.equipmentLoans)
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : 'Failed to load livelihood data')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  async function submitAction(payload: Record<string, unknown>, success: string, form?: HTMLFormElement) {
    setSubmitting(true)
    setMessage('')

    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before using livelihood services.')

      const result = await postJsonWithOfflineQueue('/api/livelihood', payload, token)
      if (result.queued) {
        setMessage('You are offline. This livelihood action was queued and will sync automatically.')
        form?.reset()
        return
      }
      if (!result.response?.ok) throw new Error(result.data.error || 'Livelihood action failed')

      setMessage(success)
      form?.reset()
      await loadLivelihoodData()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Livelihood action failed')
    } finally {
      setSubmitting(false)
    }
  }

  async function createBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await submitAction({
      action: 'create_business',
      business_name: String(data.get('business_name') || ''),
      business_type: String(data.get('business_type') || ''),
      location: String(data.get('location') || ''),
      description: String(data.get('description') || ''),
    }, 'Business profile created.', form)
  }

  async function applyMicrofinance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await submitAction({
      action: 'apply_microfinance',
      business_id: selectedBusiness,
      amount_requested: Number(data.get('amount_requested')),
      purpose: String(data.get('purpose') || ''),
      loan_term_months: Number(data.get('loan_term_months')),
    }, 'Microfinance application submitted.', form)
  }

  async function registerMentor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    await submitAction({
      action: 'register_mentor',
      expertise_areas: splitList(data.get('expertise_areas')),
    }, 'Business mentor profile registered.', form)
  }

  async function requestMentorship(mentorUserId: string) {
    await submitAction({
      action: 'request_mentorship',
      mentor_user_id: mentorUserId,
      business_id: selectedBusiness || null,
    }, 'Mentorship relationship requested.')
  }

  async function borrowEquipment(equipmentId: string) {
    await submitAction({
      action: 'borrow_equipment',
      equipment_id: equipmentId,
      borrow_duration_days: 7,
    }, 'Equipment loan request recorded.')
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold text-foreground">
            <TrendingUp className="h-8 w-8 text-green-600" /><TranslatedText messageKey="ui_text.text_9ebe81fded08" /></h1>
          <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_894f71061cee" /></p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <Card className="p-5">
            <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_f6e931bf945d" /></p>
            <p className="text-3xl font-bold text-green-700">{stats.businesses}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted-foreground"><TranslatedText messageKey="resources.mentors" /></p>
            <p className="text-3xl font-bold text-blue-700">{stats.mentors}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_e7b8728ffee2" /></p>
            <p className="text-3xl font-bold text-purple-700">{stats.equipment}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_4d81d050a95c" /></p>
            <p className="text-3xl font-bold text-orange-700">{stats.myBusinesses}</p>
          </Card>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setTab('business')} variant={tab === 'business' ? 'default' : 'outline'}><Briefcase className="mr-2 h-4 w-4" /><TranslatedText messageKey="ui_text.text_d6663dda5fe9" /></Button>
          <Button onClick={() => setTab('microfinance')} variant={tab === 'microfinance' ? 'default' : 'outline'}><DollarSign className="mr-2 h-4 w-4" /><TranslatedText messageKey="ui_text.text_e912c5319025" /></Button>
          <Button onClick={() => setTab('mentors')} variant={tab === 'mentors' ? 'default' : 'outline'}><Users className="mr-2 h-4 w-4" /><TranslatedText messageKey="resources.mentors" /></Button>
          <Button onClick={() => setTab('equipment')} variant={tab === 'equipment' ? 'default' : 'outline'}><Wrench className="mr-2 h-4 w-4" /><TranslatedText messageKey="ui_text.text_36155d48f460" /></Button>
        </div>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        {tab === 'business' && (
          <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_9c9a1c33ce45" /></h2>
              <form onSubmit={createBusiness} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="business_name"><TranslatedText messageKey="ui_text.text_a8e3901b099e" /></Label>
                  <Input id="business_name" name="business_name" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="business_type"><TranslatedText messageKey="ui_text.text_9e7730801a0b" /></Label>
                  <Input id="business_type" name="business_type" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location"><TranslatedText messageKey="common.location" /></Label>
                  <Input id="location" name="location" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description"><TranslatedText messageKey="common.description" /></Label>
                  <Textarea id="description" name="description" />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}><TranslatedText messageKey="ui_text.text_b992caf4a97d" /></Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_dafda697394f" /></h2>
              {loading ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_0298be60098a" /></p>
              ) : businesses.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_81e1cafce03c" /></p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {businesses.map((business) => (
                    <div key={business.id} className="rounded-md border p-3">
                      <p className="font-semibold">{business.business_name}</p>
                      <p className="text-sm text-muted-foreground">{business.business_type} {business.location ? `| ${business.location}` : ''}</p>
                      <p className="text-xs uppercase text-muted-foreground">{business.status}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'microfinance' && (
          <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_f92caf2a92eb" /></h2>
              <form onSubmit={applyMicrofinance} className="space-y-4">
                <div className="space-y-2">
                  <Label><TranslatedText messageKey="ui_text.text_d6663dda5fe9" /></Label>
                  <Select value={selectedBusiness} onValueChange={setSelectedBusiness}>
                    <SelectTrigger><SelectValue placeholder="Choose business" /></SelectTrigger>
                    <SelectContent>
                      {myBusinesses.map((business) => (
                        <SelectItem key={business.id} value={business.id}>{business.business_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="amount_requested"><TranslatedText messageKey="ui_text.text_a6ebced2c942" /></Label>
                    <Input id="amount_requested" name="amount_requested" type="number" min="1" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="loan_term_months"><TranslatedText messageKey="ui_text.text_02f7d93a33c9" /></Label>
                    <Input id="loan_term_months" name="loan_term_months" type="number" min="1" required />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="purpose"><TranslatedText messageKey="ui_text.text_a0fb821bdaf9" /></Label>
                  <Textarea id="purpose" name="purpose" required />
                </div>
                <Button type="submit" className="w-full" disabled={submitting || !selectedBusiness}><TranslatedText messageKey="ui_text.text_f326633a198c" /></Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_ede8cd3e1a85" /></h2>
              {myBusinesses.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_f19179f71536" /></p>
              ) : (
                <div className="space-y-3">
                  {myBusinesses.map((business) => (
                    <div key={business.id} className="rounded-md border p-3">
                      <p className="font-semibold">{business.business_name}</p>
                      <p className="text-sm text-muted-foreground">{business.business_type}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'mentors' && (
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_dbf93bccb410" /></h2>
              <form onSubmit={registerMentor} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="expertise_areas"><TranslatedText messageKey="ui_text.text_038081427add" /></Label>
                  <Input id="expertise_areas" name="expertise_areas" placeholder="farming, retail, accounting" required />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}><TranslatedText messageKey="ui_text.text_84268c918547" /></Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_f781556dfe11" /></h2>
              {mentors.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_2f62e6bbaa5b" /></p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {mentors.map((mentor) => (
                    <div key={mentor.id} className="rounded-md border p-3">
                      <p className="font-semibold">{mentor.expertise_areas.join(', ') || 'Business mentor'}</p>
                      <p className="text-sm text-muted-foreground">{mentor.availability_hours}<TranslatedText messageKey="ui_text.text_884e283b7ab8" />{mentor.mentees_count}<TranslatedText messageKey="ui_text.text_f2ef90cbe9a4" /></p>
                      <Button size="sm" className="mt-3" disabled={submitting} onClick={() => requestMentorship(mentor.user_id)}><TranslatedText messageKey="ui_text.text_7e1158d43064" /></Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'equipment' && (
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_df3f5c6ccfa6" /></h2>
              {equipment.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_456d414ad7d1" /></p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {equipment.map((item) => (
                    <div key={item.id} className="rounded-md border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{item.item_name}</p>
                          <p className="text-sm text-muted-foreground">{item.equipment_type}<TranslatedText messageKey="ui_text.text_5adbc2b8c5c1" />{item.quantity_available}<TranslatedText messageKey="ui_text.text_3e36fb31b5a2" /></p>
                        </div>
                        <Button size="sm" disabled={submitting || item.quantity_available < 1} onClick={() => borrowEquipment(item.id)}><TranslatedText messageKey="ui_text.text_cb4702d3f3cd" /></Button>
                      </div>
                      {item.description && <p className="mt-2 text-sm">{item.description}</p>}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_0f2cff8544a4" /></h2>
              {equipmentLoans.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_b5ed761f4c3b" /></p>
              ) : (
                <div className="space-y-3">
                  {equipmentLoans.map((loan) => (
                    <div key={loan.id} className="rounded-md border p-3">
                      <p className="font-semibold">{loan.equipment?.item_name || loan.equipment_id}</p>
                      <p className="text-xs text-muted-foreground">{new Date(loan.borrowed_date).toLocaleString()}</p>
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
