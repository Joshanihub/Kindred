'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Link } from '@/lib/navigation'
import { useTranslations } from 'next-intl'

type Props = {
  eventId: string
  eventDate: string | null
}

export function VolunteerRegisterButton({ eventId, eventDate }: Props) {
  const t = useTranslations('volunteer')
  const common = useTranslations('common')
  const [submitting, setSubmitting] = useState(false)
  const [registered, setRegistered] = useState(false)
  const [message, setMessage] = useState('')
  const [needsSignIn, setNeedsSignIn] = useState(false)
  const [registrationOpen] = useState(() => eventDate !== null && Date.parse(eventDate) > Date.now())

  if (!registrationOpen) return null

  async function register() {
    setSubmitting(true)
    setMessage('')
    setNeedsSignIn(false)

    try {
      const response = await fetch('/api/volunteer', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register', eventId }),
      })
      await response.json()

      if (response.status === 401) {
        setNeedsSignIn(true)
        return
      }
      if (!response.ok) {
        setMessage(common('error'))
        return
      }

      setRegistered(true)
      setMessage(common('success'))
    } catch {
      setMessage(common('error'))
    } finally {
      setSubmitting(false)
    }
  }

  if (needsSignIn) {
    return <Button className="w-full" variant="outline" asChild><Link href="/auth/sign-in">{common('sign_in_required')}</Link></Button>
  }

  return (
    <div className="space-y-2">
      <Button className="w-full" onClick={register} disabled={submitting || registered}>
        {registered ? common('success') : submitting ? common('loading') : t('register')}
      </Button>
      {message && <p className="text-center text-sm text-muted-foreground" role="status">{message}</p>}
    </div>
  )
}