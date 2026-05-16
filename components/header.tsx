'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Heart, Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

const navItems = [
  ['Crisis', '/crisis'],
  ['Supplies', '/supply-hub'],
  ['Family', '/family-safety'],
  ['Maps', '/maps'],
  ['Verify', '/verification'],
  ['Translate', '/translations'],
  ['Skills', '/skills'],
  ['Livelihood', '/livelihood'],
  ['Mentors', '/mentor'],
  ['News', '/news'],
  ['Medical', '/medical'],
  ['Health', '/mental-health'],
  ['Legal', '/legal-aid'],
  ['Orgs', '/organizations'],
  ['Impact', '/impact'],
]

export function Header() {
  const pathname = usePathname()
  const locale = pathname?.match(/^\/([a-z]{2}(?:-[A-Z]{2})?)(?:\/|$)/)?.[1]
  const featureHref = (href: string) => {
    if (href.startsWith('/auth')) return href
    return locale && locale !== 'en' ? `/${locale}${href}` : href
  }

  return (
    <header className="border-b border-border bg-background sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link href={locale ? `/${locale}` : '/'} className="flex items-center gap-2 group">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Heart className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="font-bold text-xl text-foreground group-hover:text-primary transition-colors">
            ACCORD
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-4 text-sm">
          {navItems.map(([label, href]) => (
            <Link key={href} href={featureHref(href)} className="text-foreground hover:text-primary transition-colors">
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Button variant="outline" asChild className="hidden sm:inline-flex">
            <Link href="/auth/sign-in">Sign In</Link>
          </Button>
          <Button asChild className="hidden sm:flex">
            <Link href="/auth/sign-up">Get Started</Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="md:hidden" aria-label="Open navigation">
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80">
              <SheetHeader>
                <SheetTitle>ACCORD</SheetTitle>
              </SheetHeader>
              <nav className="mt-6 grid gap-2">
                {navItems.map(([label, href]) => (
                  <Link
                    key={href}
                    href={featureHref(href)}
                    className="rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {label}
                  </Link>
                ))}
              </nav>
              <div className="mt-6 grid gap-2">
                <Button variant="outline" asChild>
                  <Link href="/auth/sign-in">Sign In</Link>
                </Button>
                <Button asChild>
                  <Link href="/auth/sign-up">Get Started</Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
