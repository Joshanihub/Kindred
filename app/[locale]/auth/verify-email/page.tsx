'use client'

import { FormEvent, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { authClient } from '@/lib/auth/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Link } from '@/lib/navigation'

export default function VerifyEmailPage() {
  const t = useTranslations('auth')
  const common = useTranslations('common')
  const searchParams = useSearchParams()
  const [email, setEmail] = useState(searchParams.get('email') ?? '')
  const [otp, setOtp] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      const { error: verificationError } = await authClient.verifyEmail({ query: { token: otp } })
      if (verificationError) throw new Error(verificationError.message)
      setMessage('Your email has been verified. You can now sign in.')
    } catch (verificationError: unknown) {
      setError(verificationError instanceof Error ? verificationError.message : 'Email verification failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-16 max-w-md">
        <h1 className="text-3xl font-bold text-foreground mb-4">{t('verification')}</h1>
        <form onSubmit={handleVerify} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="verification-email">{t('email_label')}</Label>
            <Input id="verification-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="verification-code">{t('verification')}</Label>
            <Input id="verification-code" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value)} required />
          </div>
          {message && <p role="status" className="text-sm text-green-700">{message}</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t('loading') : common('submit')}
          </Button>
        </form>
        <div>
          <Button asChild variant="link" className="px-0">
            <Link href="/auth/sign-in">{t('login_button')}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
