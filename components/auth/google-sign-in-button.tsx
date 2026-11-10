'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth/client'

export function GoogleSignInButton() {
  const t = useTranslations('auth')
  const locale = useLocale()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function handleSignIn() {
    setPending(true)
    setFailed(false)

    try {
      const callbackURL = new URL(`/${locale}/auth/callback`, window.location.origin).toString()
      const { error } = await authClient.signIn.social({
        provider: 'google',
        callbackURL,
      })
      if (error) {
        setFailed(true)
        setPending(false)
      }
    } catch {
      setFailed(true)
      setPending(false)
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        isLoading={pending}
        loadingText={t('signing_in')}
        onClick={handleSignIn}
        aria-label={`Google ${t('login_button')}`}
      >
        <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.91c-.58 2.96-2.25 5.48-4.73 7.18l7.64 5.92c4.46-4.12 7.16-10.2 7.16-17.57Z" />
          <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" />
          <path fill="#34A853" d="M24 48c6.47 0 11.91-2.13 15.88-5.88l-7.64-5.92c-2.12 1.42-4.83 2.26-8.24 2.26-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
        </svg>
        <span>{t('login_button')}</span>
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t('login_failed')}
        </p>
      )}
    </div>
  )
}
