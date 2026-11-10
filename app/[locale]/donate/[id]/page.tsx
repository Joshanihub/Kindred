'use client'

import { useState, useEffect, useRef, type FormEvent } from 'react'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, Heart } from 'lucide-react'
import { Campaign } from '@/lib/types'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { ScreenReaderAnnouncer } from '@/components/sr-announcer'

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null

export default function DonatePage() {
  const t = useTranslations('donate')
  const common = useTranslations('common')
  const params = useParams()
  const campaignId = params.id as string

  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [donationError, setDonationError] = useState<string | null>(null)
  const idempotencyKeyRef = useRef<string | null>(null)
  const [formData, setFormData] = useState({
    amount: '50',
    donor_name: '',
    donor_email: '',
    message: '',
    anonymous: false,
  })

  useEffect(() => {
    async function loadCampaign() {
      try {
        const response = await fetch(`/api/campaigns?id=${campaignId}`)

        if (!response.ok) throw new Error('Failed to load campaign')
        const data = await response.json()
        setCampaign(data)
      } catch (error) {
        console.error('Failed to load campaign:', error)
      } finally {
        setLoading(false)
      }
    }

    loadCampaign()
  }, [campaignId])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setDonationError(null)
    const idempotencyKey = idempotencyKeyRef.current ?? crypto.randomUUID()
    idempotencyKeyRef.current = idempotencyKey

    try {
      const response = await fetch('/api/donations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          campaignId,
          amount: Number(formData.amount),
          anonymous: formData.anonymous,
          donorEmail: formData.anonymous ? null : formData.donor_email || null,
          message: formData.message || null,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Failed to start donation')
      }

      setClientSecret(result.clientSecret)
      idempotencyKeyRef.current = null
    } catch (error) {
      console.error('Donation error:', error)
      setDonationError(error instanceof Error ? error.message : t('payment_failed'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">{common('loading')}</p>
        </div>
      </div>
    )
  }

  if (!campaign) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">{common('error')}</p>
            <Button asChild>
              <Link href="/campaigns">{t('back')}</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-12">
        <Button variant="ghost" asChild className="mb-8">
          <Link href={`/campaigns/${campaign.slug}`}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('back')}
          </Link>
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {/* Form */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>{t('make_a_donation')}</CardTitle>
                <CardDescription>
                  {t('support_campaign', { title: campaign.title })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScreenReaderAnnouncer message={donationError || ''} priority="assertive" />
                
                {!stripePromise && (
                  <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                    {t('stripe_not_configured')}
                  </div>
                )}

                {donationError && (
                  <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                    {donationError}
                  </div>
                )}

                {!clientSecret ? (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="amount">{t('donation_amount_usd')}</Label>
                    <div className="flex gap-2">
                      <Input
                        id="amount"
                        type="number"
                        min="1"
                        step="0.01"
                        value={formData.amount}
                        onChange={(e) => {
                          idempotencyKeyRef.current = null
                          setFormData({ ...formData, amount: e.target.value })
                        }}
                        placeholder="50"
                      />
                      <span className="flex items-center text-muted-foreground">{t('usd')}</span>
                    </div>
                  </div>

                  {!formData.anonymous && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="name">{t('full_name')}</Label>
                        <Input
                          id="name"
                          value={formData.donor_name}
                          onChange={(e) => {
                            idempotencyKeyRef.current = null
                            setFormData({ ...formData, donor_name: e.target.value })
                          }}
                          placeholder={t('your_name')}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="email">{t('email_address')}</Label>
                        <Input
                          id="email"
                          type="email"
                          value={formData.donor_email}
                          onChange={(e) => {
                            idempotencyKeyRef.current = null
                            setFormData({ ...formData, donor_email: e.target.value })
                          }}
                          placeholder={t('your_email')}
                        />
                      </div>
                    </>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="message">{t('message_optional')}</Label>
                    <Input
                      id="message"
                      value={formData.message}
                      onChange={(e) => {
                        idempotencyKeyRef.current = null
                        setFormData({ ...formData, message: e.target.value })
                      }}
                      placeholder={t('share_why')}
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="anonymous"
                      checked={formData.anonymous}
                      onChange={(e) => {
                        idempotencyKeyRef.current = null
                        setFormData({ ...formData, anonymous: e.target.checked })
                      }}
                      className="rounded border border-input"
                    />
                    <Label htmlFor="anonymous" className="font-normal cursor-pointer">
                      {t('make_anonymous')}
                    </Label>
                  </div>

                  <Button
                    type="submit"
                    disabled={submitting || !stripePromise}
                    className="w-full"
                    size="lg"
                  >
                    <Heart className="w-4 h-4 mr-2" />
                    {submitting ? t('processing') : t('donate_amount', { amount: formData.amount })}
                  </Button>

                  <p className="text-xs text-muted-foreground text-center">
                    {t('secure_encryption')}
                  </p>
                </form>
                ) : (
                  <Elements stripe={stripePromise} options={{ clientSecret }}>
                    <StripeCheckoutForm
                      returnUrl={`${window.location.origin}/campaigns/${campaign.slug}?donated=true`}
                      t={t}
                    />
                  </Elements>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Summary */}
          <div>
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle className="text-lg">{campaign.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {campaign.image_url && (
                  <div className="w-full h-40 rounded bg-muted overflow-hidden">
                    <img
                      src={campaign.image_url}
                      alt={campaign.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {campaign.description}
                </p>
                <div className="pt-4 border-t border-border space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {`${t('goal')}: ${((campaign.goal_amount || 0) / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' })}`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {`${t('raised')}: ${(campaign.raised_amount / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' })}`}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

function StripeCheckoutForm({
  returnUrl,
  t,
}: {
  returnUrl: string
  t: (key: 'payment_failed' | 'confirming' | 'confirm_payment') => string
}) {
  const stripe = useStripe()
  const elements = useElements()
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePayment = async (event: FormEvent) => {
    event.preventDefault()

    if (!stripe || !elements) return

    setPaying(true)
    setError(null)

    const result = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: returnUrl,
      },
    })

    if (result.error) {
      setError(result.error.message || t('payment_failed'))
      setPaying(false)
    }
  }

  return (
    <form onSubmit={handlePayment} className="space-y-6">
      <PaymentElement />
      <ScreenReaderAnnouncer message={error || ''} priority="assertive" />
      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <Button type="submit" disabled={!stripe || !elements || paying} className="w-full" size="lg">
        <Heart className="w-4 h-4 mr-2" />
        {paying ? t('confirming') : t('confirm_payment')}
      </Button>
    </form>
  )
}
