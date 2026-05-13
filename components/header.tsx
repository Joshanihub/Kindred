'use client'

import Link from 'next/link'
import { Heart } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function Header() {
  return (
    <header className="border-b border-border bg-background sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Heart className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="font-bold text-xl text-foreground group-hover:text-primary transition-colors">
            ACCORD
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-4 text-sm">
          {/* Tier 1: Crisis Response */}
          <Link href="/crisis" className="text-foreground hover:text-primary transition-colors">
            Crisis
          </Link>
          <Link href="/supply-hub" className="text-foreground hover:text-primary transition-colors">
            Supplies
          </Link>
          <Link href="/family-safety" className="text-foreground hover:text-primary transition-colors">
            Family
          </Link>

          {/* Tier 2: Livelihood */}
          <Link href="/skills" className="text-foreground hover:text-primary transition-colors">
            Skills
          </Link>
          <Link href="/livelihood" className="text-foreground hover:text-primary transition-colors">
            Livelihood
          </Link>

          {/* Tier 3: Support */}
          <Link href="/mental-health" className="text-foreground hover:text-primary transition-colors">
            Health
          </Link>
          <Link href="/legal-aid" className="text-foreground hover:text-primary transition-colors">
            Legal
          </Link>

          {/* Tier 4: Impact */}
          <Link href="/organizations" className="text-foreground hover:text-primary transition-colors">
            Orgs
          </Link>
          <Link href="/impact" className="text-foreground hover:text-primary transition-colors">
            Impact
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <Button variant="outline" asChild>
            <Link href="/auth/sign-in">Sign In</Link>
          </Button>
          <Button asChild className="hidden sm:flex">
            <Link href="/auth/sign-up">Get Started</Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
