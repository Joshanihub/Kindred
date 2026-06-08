'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { BadgeCheck, FileCheck2, ShieldCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'

type VerificationRequest = {
  id: string
  verification_type: string
  status: string
  verified_documents: string[]
  created_at: string
}

type HelperBadge = {
  id: string
  user_id: string
  badge_type: string
  verified: boolean
  verified_at?: string | null
  created_at: string
}

async function getSession() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session
}

export default function VerificationPage() {
  const t = useTranslations('verification')
  const common = useTranslations('common')
  const [userId, setUserId] = useState<string | null>(null)
  const [requests, setRequests] = useState<VerificationRequest[]>([])
  const [badges, setBadges] = useState<HelperBadge[]>([])
  const [publicBadges, setPublicBadges] = useState<HelperBadge[]>([])
  const [type, setType] = useState('identity')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadVerificationData()
  }, [])

  async function loadVerificationData() {
    setMessage('')

    try {
      const session = await getSession()
      setUserId(session?.user.id ?? null)

      const publicResponse = await fetch('/api/verification', { cache: 'no-store' })
      const publicData = await publicResponse.json()
      if (publicResponse.ok) setPublicBadges(publicData.badges || [])

      if (!session?.user.id) return

      const response = await fetch(`/api/verification?user_id=${session.user.id}`, { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to load verification profile')

      setRequests(data.verifications || [])
      setBadges(data.badges || [])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load verification data')
    }
  }

  async function requestVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')

    try {
      const session = await getSession()
      if (!session?.access_token) throw new Error('Sign in before requesting verification.')

      const form = new FormData(event.currentTarget)
      const documents = String(form.get('documents') || '')
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean)

      const response = await fetch('/api/verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          verification_type: type,
          verified_documents: documents,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to request verification')

      event.currentTarget.reset()
      setMessage('Verification request submitted for moderator review.')
      await loadVerificationData()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to request verification')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold text-foreground">
            <BadgeCheck className="h-8 w-8 text-green-600" />
            Verified Helper Badges
          </h1>
          <p className="text-muted-foreground">
            Request verification for trusted humanitarian roles and view active verified badges.
          </p>
        </div>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
          <Card className="p-6">
            <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
              <FileCheck2 className="h-5 w-5" />
              Request verification
            </h2>
            {!userId && (
              <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                Sign in to submit and track your verification requests.
              </p>
            )}
            <form onSubmit={requestVerification} className="space-y-4">
              <div className="space-y-2">
                <Label>Verification type</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="identity">Identity</SelectItem>
                    <SelectItem value="medical_professional">Medical professional</SelectItem>
                    <SelectItem value="legal_expert">Legal expert</SelectItem>
                    <SelectItem value="translator">Translator</SelectItem>
                    <SelectItem value="logistics">Logistics / supply</SelectItem>
                    <SelectItem value="community_leader">Community leader</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="documents">Document URLs or references</Label>
                <Textarea id="documents" name="documents" placeholder="One document URL or reference per line" />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Request'}
              </Button>
            </form>
          </Card>

          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <ShieldCheck className="h-5 w-5" />
                Your verification status
              </h2>
              {requests.length === 0 && badges.length === 0 ? (
                <p className="text-sm text-muted-foreground">No personal verification records loaded.</p>
              ) : (
                <div className="grid gap-3">
                  {badges.map((badge) => (
                    <div key={badge.id} className="rounded-md border p-3">
                      <Badge className="mb-2">Verified badge</Badge>
                      <p className="font-semibold">{badge.badge_type.replaceAll('_', ' ')}</p>
                      <p className="text-xs text-muted-foreground">
                        {badge.verified_at ? `Issued ${new Date(badge.verified_at).toLocaleString()}` : 'Issued'}
                      </p>
                    </div>
                  ))}
                  {requests.map((request) => (
                    <div key={request.id} className="rounded-md border p-3">
                      <Badge variant="outline" className="mb-2">{request.status}</Badge>
                      <p className="font-semibold">{request.verification_type.replaceAll('_', ' ')}</p>
                      <p className="text-xs text-muted-foreground">
                        Requested {new Date(request.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold">Active verified helpers</h2>
              {publicBadges.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active verified helper badges are published yet.</p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {publicBadges.map((badge) => (
                    <div key={badge.id} className="rounded-md border p-3">
                      <BadgeCheck className="mb-2 h-5 w-5 text-green-600" />
                      <p className="font-semibold">{badge.badge_type.replaceAll('_', ' ')}</p>
                      <p className="text-xs text-muted-foreground">User ID: {badge.user_id}</p>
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
