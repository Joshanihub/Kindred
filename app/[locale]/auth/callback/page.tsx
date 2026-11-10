'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Link } from '@/lib/navigation'
import { authClient } from '@/lib/auth/client'

export default function AuthCallbackPage() {
  const t = useTranslations('auth')
  const common = useTranslations('common')
  const router = useRouter()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true

    async function finishSignIn() {
      try {
        const { data, error } = await authClient.getSession()
        if (error || !data?.user) {
          throw new Error('No authenticated session was returned.')
        }

        const profileResponse = await fetch('/api/me', {
          cache: 'no-store',
          credentials: 'same-origin',
        })
        if (!profileResponse.ok) {
          throw new Error('The authenticated profile could not be synchronized.')
        }

        if (active) router.replace('/dashboard')
      } catch {
        if (active) setFailed(true)
      }
    }

    void finishSignIn()
    return () => {
      active = false
    }
  }, [router])

  if (failed) {
    return (
      <main className="container mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4">
        <h1 className="text-2xl font-bold">{common('error')}</h1>
        <p role="alert" className="text-center text-muted-foreground">{t('login_failed')}</p>
        <Button asChild>
          <Link href="/auth/sign-in">{t('login_button')}</Link>
        </Button>
      </main>
    )
  }

  return (
    <main className="container mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
      <p role="status" aria-live="polite" className="text-muted-foreground">{common('loading')}</p>
    </main>
  )
}
