'use client'

import { type FormEvent, useEffect, useState } from 'react'
import { BadgeCheck, FileCheck2, ShieldCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { getSession } from '@/lib/auth'
import { TranslatedText } from '@/components/translated-text'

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

export default function VerificationPage() {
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
            <BadgeCheck className="h-8 w-8 text-green-600" /><TranslatedText messageKey="ui_text.text_571b8413f7d9" /></h1>
          <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_92a88be0948f" /></p>
        </div>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
          <Card className="p-6">
            <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
              <FileCheck2 className="h-5 w-5" /><TranslatedText messageKey="ui_text.text_176690d57bf7" /></h2>
            {!userId && (
              <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><TranslatedText messageKey="ui_text.text_265309f8f57a" /></p>
            )}
            <form onSubmit={requestVerification} className="space-y-4">
              <div className="space-y-2">
                <Label><TranslatedText messageKey="ui_text.text_41a9c36c4f89" /></Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="identity"><TranslatedText messageKey="ui_text.text_7e5a975b6add" /></SelectItem>
                    <SelectItem value="medical_professional"><TranslatedText messageKey="ui_text.text_264a0dae4d3f" /></SelectItem>
                    <SelectItem value="legal_expert"><TranslatedText messageKey="ui_text.text_074beeb1ff63" /></SelectItem>
                    <SelectItem value="translator"><TranslatedText messageKey="ui_text.text_1fafc51374f7" /></SelectItem>
                    <SelectItem value="logistics"><TranslatedText messageKey="ui_text.text_570c227c0dd8" /></SelectItem>
                    <SelectItem value="community_leader"><TranslatedText messageKey="ui_text.text_ce3739061112" /></SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="documents"><TranslatedText messageKey="ui_text.text_238d2a8cf965" /></Label>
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
                <ShieldCheck className="h-5 w-5" /><TranslatedText messageKey="ui_text.text_63746b379821" /></h2>
              {requests.length === 0 && badges.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_38b363095859" /></p>
              ) : (
                <div className="grid gap-3">
                  {badges.map((badge) => (
                    <div key={badge.id} className="rounded-md border p-3">
                      <Badge className="mb-2"><TranslatedText messageKey="ui_text.text_47ac519d722e" /></Badge>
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
                      <p className="text-xs text-muted-foreground"><TranslatedText messageKey="ui_text.text_3e14c489edb1" />{new Date(request.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 text-xl font-bold"><TranslatedText messageKey="ui_text.text_025c1662c993" /></h2>
              {publicBadges.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_9454f0f2e2e9" /></p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {publicBadges.map((badge) => (
                    <div key={badge.id} className="rounded-md border p-3">
                      <BadgeCheck className="mb-2 h-5 w-5 text-green-600" />
                      <p className="font-semibold">{badge.badge_type.replaceAll('_', ' ')}</p>
                      <p className="text-xs text-muted-foreground"><TranslatedText messageKey="ui_text.text_72f857d4ca84" />{badge.user_id}</p>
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
