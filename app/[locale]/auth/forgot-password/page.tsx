'use client'

import Link from 'next/link'
import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { resetPassword } from '@/lib/auth'
import { TranslatedText } from '@/components/translated-text'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      await resetPassword(email)
      setMessage('Check your email for a secure password reset link.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send reset link')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-16 max-w-md">
        <Card>
          <CardHeader>
            <CardTitle><TranslatedText messageKey="auth.reset_password" /></CardTitle>
            <CardDescription><TranslatedText messageKey="ui_text.text_0c6282162065" /></CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleReset} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="reset-email"><TranslatedText messageKey="auth.email" /></Label>
                <Input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
              {message && <div className="rounded-lg bg-green-500/10 p-3 text-sm text-green-700">{message}</div>}
              {error && <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Sending...' : 'Send Reset Link'}
              </Button>
            </form>
            <Button asChild variant="link" className="mt-4 px-0">
              <Link href="/auth/sign-in"><TranslatedText messageKey="ui_text.text_c65048d3ff47" /></Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
