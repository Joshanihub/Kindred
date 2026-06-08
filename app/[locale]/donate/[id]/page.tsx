'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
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

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null

export default function DonatePage() {
  const t = useTranslations('donate')
  const params = useParams()
  const router = useRouter()
  const campaignId = params.id as string

  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [donationError, setDonationError] = useState<string | null>(null)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setDonationError(null)

    try {
      const response = await fetch('/api/donations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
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
    } catch (error) {
      console.error('Donation error:', error)
      setDonationError(error instanceof Error ? error.message : 'Failed to process donation. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!campaign) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">Campaign not found</p>
            <Button asChild>
              <Link href="/campaigns">Back to Campaigns</Link>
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
            Back
          </Link>
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {/* Form */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Make a Donation</CardTitle>
                <CardDescription>
                  Support {campaign.title} and make a real difference
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!stripePromise && (
                  <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                    Stripe is not configured. Set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY to enable checkout.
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
                    <Label htmlFor="amount">Donation Amount (USD)</Label>
                    <div className="flex gap-2">
                      <Input
                        id="amount"
                        type="number"
                        min="1"
                        step="0.01"
                        value={formData.amount}
                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                        placeholder="50"
                      />
                      <span className="flex items-center text-muted-foreground">USD</span>
                    </div>
                  </div>

                  {!formData.anonymous && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                          id="name"
                          value={formData.donor_name}
                          onChange={(e) => setFormData({ ...formData, donor_name: e.target.value })}
                          placeholder="Your name"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="email">Email Address</Label>
                        <Input
                          id="email"
                          type="email"
                          value={formData.donor_email}
                          onChange={(e) => setFormData({ ...formData, donor_email: e.target.value })}
                          placeholder="your@email.com"
                        />
                      </div>
                    </>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="message">Message (Optional)</Label>
                    <Input
                      id="message"
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Share why you support this cause..."
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="anonymous"
                      checked={formData.anonymous}
                      onChange={(e) => setFormData({ ...formData, anonymous: e.target.checked })}
                      className="rounded border border-input"
                    />
                    <Label htmlFor="anonymous" className="font-normal cursor-pointer">
                      Make this donation anonymous
                    </Label>
                  </div>

                  <Button
                    type="submit"
                    disabled={submitting || !stripePromise}
                    className="w-full"
                    size="lg"
                  >
                    <Heart className="w-4 h-4 mr-2" />
                    {submitting ? 'Processing...' : `Donate $${formData.amount}`}
                  </Button>

                  <p className="text-xs text-muted-foreground text-center">
                    Your donation is secure and encrypted. We never share your information.
                  </p>
                </form>
                ) : (
                  <Elements stripe={stripePromise} options={{ clientSecret }}>
                    <StripeCheckoutForm
                      returnUrl={`${window.location.origin}/campaigns/${campaign.slug}?donated=true`}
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
                    Goal: ${((campaign.goal_amount || 0) / 100).toLocaleString()}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Raised: ${(campaign.raised_amount / 100).toLocaleString()}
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

function StripeCheckoutForm({ returnUrl }: { returnUrl: string }) {
  const stripe = useStripe()
  const elements = useElements()
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePayment = async (event: React.FormEvent) => {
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
      setError(result.error.message || 'Payment failed')
      setPaying(false)
    }
  }

  return (
    <form onSubmit={handlePayment} className="space-y-6">
      <PaymentElement />
      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <Button type="submit" disabled={!stripe || !elements || paying} className="w-full" size="lg">
        <Heart className="w-4 h-4 mr-2" />
        {paying ? 'Confirming...' : 'Confirm Payment'}
      </Button>
    </form>
  )
}
