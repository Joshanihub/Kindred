'use client'

import { type FormEvent, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button'
import { signUp } from '@/lib/auth'
import { Link } from '@/lib/navigation'

export default function SignUpPage() {
  const t = useTranslations('auth')
  const footer = useTranslations('footer')
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSignUp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await signUp(email, password, displayName)
      router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('signup_failed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-12 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">{t('register_title')}</CardTitle>
            <CardDescription>
              {t('register_subtitle')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSignUp} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="display-name">{t('full_name_label')}</Label>
                <Input
                  id="display-name"
                  type="text"
                  placeholder="Your name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">{t('email_label')}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">{t('password_label')}</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? t('signing_up') : t('register_button')}
              </Button>
            </form>

            <div className="mt-4">
              <GoogleSignInButton />
            </div>

            <div className="mt-6 text-center text-sm">
              <span className="text-muted-foreground">{t('have_account')} </span>
              <Link href="/auth/sign-in" className="text-primary font-semibold hover:underline">
                {t('login_button')}
              </Link>
            </div>

            <div className="mt-6 p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground">
              <p>
                {t('i_agree')}
                {' '}
                <Link href="/terms" className="text-primary hover:underline">
                  {footer('terms_of_service')}
                </Link>
              </p>
              <p>
                {t('i_agree')}
                {' '}
                <Link href="/privacy" className="text-primary hover:underline">
                  {footer('privacy_policy')}
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
