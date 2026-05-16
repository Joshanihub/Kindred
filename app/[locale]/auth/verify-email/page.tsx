import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-16 max-w-md">
        <h1 className="text-3xl font-bold text-foreground mb-4">Check Your Email</h1>
        <p className="text-muted-foreground mb-6">
          If email confirmation is enabled, Supabase will send a verification link to finish
          account setup.
        </p>
        <Button asChild>
          <Link href="/auth/sign-in">Go to Sign In</Link>
        </Button>
      </div>
    </div>
  )
}
