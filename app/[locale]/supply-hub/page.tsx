'use client'

import { FormEvent, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Handshake, MapPin, Package, Plus } from 'lucide-react'
import { ScreenReaderAnnouncer } from '@/components/sr-announcer'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'
import { TranslatedText } from '@/components/translated-text'

type SupplyItem = {
  id: string
  supply_type: string
  quantity: number
  unit: string
  location_name: string
  description?: string | null
  urgency_level?: string | null
  status: string
  created_at?: string
}

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export default function SupplyHubPage() {
  const t = useTranslations('supply_hub')
  const [requests, setRequests] = useState<SupplyItem[]>([])
  const [offers, setOffers] = useState<SupplyItem[]>([])
  const [tab, setTab] = useState<'requests' | 'offers'>('requests')
  const [formType, setFormType] = useState<'request' | 'offer'>('request')
  const [selectedRequest, setSelectedRequest] = useState('')
  const [selectedOffer, setSelectedOffer] = useState('')
  const [matchQuantity, setMatchQuantity] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  const items = tab === 'requests' ? requests : offers
  const compatibleOffers = useMemo(() => {
    const request = requests.find((item) => item.id === selectedRequest)
    if (!request) return offers
    return offers.filter((offer) => offer.supply_type.toLowerCase() === request.supply_type.toLowerCase())
  }, [offers, requests, selectedRequest])

  useEffect(() => {
    fetchSupplies()
  }, [])

  useEffect(() => {
    let supabase: ReturnType<typeof createClient> | null = null
    const channels: Array<ReturnType<ReturnType<typeof createClient>['channel']>> = []

    try {
      supabase = createClient()
      channels.push(
        supabase.channel('tier1-supply-requests')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'supply_requests' }, fetchSupplies)
          .subscribe()
      )
      channels.push(
        supabase.channel('tier1-supply-offers')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'supply_offers' }, fetchSupplies)
          .subscribe()
      )
    } catch {
      supabase = null
    }

    return () => {
      if (supabase) channels.forEach((channel) => supabase?.removeChannel(channel))
    }
  }, [])

  async function fetchSupplies() {
    setLoading(true)
    try {
      const [requestResponse, offerResponse] = await Promise.all([
        fetch('/api/supply-matching?type=requests', { cache: 'no-store' }),
        fetch('/api/supply-matching?type=offers', { cache: 'no-store' }),
      ])
      const [requestData, offerData] = await Promise.all([
        requestResponse.json(),
        offerResponse.json(),
      ])
      if (!requestResponse.ok) throw new Error(t('failed_load_campaign'))
      if (!offerResponse.ok) throw new Error(offerData.error || 'Failed to load offers')
      setRequests(requestData.requests || [])
      setOffers(offerData.offers || [])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t('failed_load_supplies'))
    } finally {
      setLoading(false)
    }
  }

  async function createListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')

    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before posting a supply request or offer.')

      const form = new FormData(event.currentTarget)
      const response = await fetch('/api/supply-matching', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type: formType,
          supply_type: String(form.get('supply_type') || ''),
          quantity: Number(form.get('quantity')),
          unit: String(form.get('unit') || ''),
          urgency_level: formType === 'request' ? String(form.get('urgency_level') || 'medium') : null,
          location_name: String(form.get('location_name') || ''),
          latitude: form.get('latitude') ? Number(form.get('latitude')) : null,
          longitude: form.get('longitude') ? Number(form.get('longitude')) : null,
          description: String(form.get('description') || ''),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || t('failed_start_donation'))

      event.currentTarget.reset()
      setMessage(formType === 'request' ? t('supply_request_posted') : t('supply_offer_posted'))
      await fetchSupplies()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to create listing')
    } finally {
      setSubmitting(false)
    }
  }

  async function createMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')

    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before confirming a supply match.')
      if (!selectedRequest || !selectedOffer) throw new Error('Choose a request and an offer to match.')

      const response = await fetch('/api/supply-matching', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          request_id: selectedRequest,
          offer_id: selectedOffer,
          quantity_matched: Number(matchQuantity),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to create match')

      setSelectedRequest('')
      setSelectedOffer('')
      setMatchQuantity('')
      setMessage(t('match_recorded'))
      await fetchSupplies()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to create match')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold text-foreground">
            <Package className="h-8 w-8" />
            {t('title')}
          </h1>
          <p className="text-muted-foreground">
            {t('description')}
          </p>
        </div>

        <ScreenReaderAnnouncer message={message} />
        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <Button onClick={() => setTab('requests')} variant={tab === 'requests' ? 'default' : 'outline'}>
                  {t('requests_tab')}<TranslatedText messageKey="ui_text.text_d21048c5c5b0" />{requests.length}<TranslatedText messageKey="ui_text.text_e7064f0b80f6" /></Button>
                <Button onClick={() => setTab('offers')} variant={tab === 'offers' ? 'default' : 'outline'}>
                  {t('offers_tab')}<TranslatedText messageKey="ui_text.text_d21048c5c5b0" />{offers.length}<TranslatedText messageKey="ui_text.text_e7064f0b80f6" /></Button>
              </div>
              <Button onClick={fetchSupplies} variant="outline">{t('refresh')}</Button>
            </div>

            {loading ? (
              <Card className="p-8 text-center text-muted-foreground">{t('loading_data')}</Card>
            ) : items.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">{t('no_open', { tab: tab === 'requests' ? t('requests_tab').toLowerCase() : t('offers_tab').toLowerCase() })}</Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {items.map((item) => (
                  <Card key={item.id} className="p-5">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-bold capitalize">{item.supply_type}</h2>
                        <p className="text-sm text-muted-foreground">{item.quantity} {item.unit}</p>
                      </div>
                      <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase">{item.status}</span>
                    </div>
                    {item.urgency_level && (
                      <p className="mb-3 text-sm font-semibold text-orange-700">{t('urgency_label')}<TranslatedText messageKey="ui_text.text_ceca32e90472" />{t(item.urgency_level as 'low' | 'medium' | 'high' | 'critical')}</p>
                    )}
                    <p className="mb-3 flex items-center gap-2 text-sm">
                      <MapPin className="h-4 w-4" />
                      {item.location_name}
                    </p>
                    {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-6">
            <Card className="p-5">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <Plus className="h-5 w-5" />
                {t('post_listing')}
              </h2>
              <form onSubmit={createListing} className="space-y-4">
                <div className="space-y-2">
                  <Label>{t('listing_type')}</Label>
                  <Select value={formType} onValueChange={(value: 'request' | 'offer') => setFormType(value)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="request">{t('request_supplies')}</SelectItem>
                      <SelectItem value="offer">{t('offer_supplies')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="supply_type">{t('supply_label')}</Label>
                    <Input id="supply_type" name="supply_type" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="unit">{t('unit')}</Label>
                    <Input id="unit" name="unit" required />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="quantity">{t('quantity')}</Label>
                    <Input id="quantity" name="quantity" type="number" min="1" step="any" required />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('urgency_label')}</Label>
                    <Select name="urgency_level" defaultValue="medium" disabled={formType === 'offer'}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">{t('low')}</SelectItem>
                        <SelectItem value="medium">{t('medium')}</SelectItem>
                        <SelectItem value="high">{t('high')}</SelectItem>
                        <SelectItem value="critical">{t('critical')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location_name">{t('location_label')}</Label>
                  <Input id="location_name" name="location_name" required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="latitude">{t('latitude_label')}</Label>
                    <Input id="latitude" name="latitude" type="number" step="any" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="longitude">{t('longitude_label')}</Label>
                    <Input id="longitude" name="longitude" type="number" step="any" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">{t('details_label')}</Label>
                  <Textarea id="description" name="description" />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? t('saving') : t('save_listing')}
                </Button>
              </form>
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <Handshake className="h-5 w-5" />
                {t('record_match')}
              </h2>
              <form onSubmit={createMatch} className="space-y-4">
                <div className="space-y-2">
                  <Label>{t('open_request')}</Label>
                  <Select value={selectedRequest} onValueChange={setSelectedRequest}>
                    <SelectTrigger><SelectValue placeholder={t('choose_request')} /></SelectTrigger>
                    <SelectContent>
                      {requests.map((request) => (
                        <SelectItem key={request.id} value={request.id}>
                          {request.supply_type}<TranslatedText messageKey="ui_text.text_fc02e199eaa2" />{request.location_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t('available_offer')}</Label>
                  <Select value={selectedOffer} onValueChange={setSelectedOffer}>
                    <SelectTrigger><SelectValue placeholder={t('choose_offer')} /></SelectTrigger>
                    <SelectContent>
                      {compatibleOffers.map((offer) => (
                        <SelectItem key={offer.id} value={offer.id}>
                          {offer.supply_type}<TranslatedText messageKey="ui_text.text_fc02e199eaa2" />{offer.location_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="match_quantity">{t('quantity_matched')}</Label>
                  <Input
                    id="match_quantity"
                    type="number"
                    min="1"
                    step="any"
                    value={matchQuantity}
                    onChange={(event) => setMatchQuantity(event.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? t('matching') : t('create_match')}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
