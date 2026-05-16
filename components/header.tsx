'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Heart, Menu, WifiOff, Wifi, ChevronDown, LayoutGrid, LifeBuoy, Zap, Newspaper } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LanguageSwitcher } from '@/components/language-switcher'
import { useConnectivity } from '@/hooks/use-connectivity'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

const primaryNav = [
  { label: 'Crisis', href: '/crisis', icon: Zap },
  { label: 'Maps', href: '/maps', icon: LifeBuoy },
  { label: 'News', href: '/news', icon: Newspaper },
]

const resourceGroups = [
  {
    label: 'Support Services',
    items: [
      ['Supplies', '/supply-hub'],
      ['Family Safety', '/family-safety'],
      ['Medical Aid', '/medical'],
      ['Mental Health', '/mental-health'],
      ['Legal Aid', '/legal-aid'],
    ],
  },
  {
    label: 'Empowerment',
    items: [
      ['Skills Training', '/skills'],
      ['Livelihood', '/livelihood'],
      ['Mentors', '/mentor'],
      ['Translations', '/translations'],
    ],
  },
  {
    label: 'Platform',
    items: [
      ['Organizations', '/organizations'],
      ['Impact Tracking', '/impact'],
      ['Verification', '/verification'],
    ],
  },
]

export function Header() {
  const pathname = usePathname()
  const locale = pathname?.match(/^\/([a-z]{2}(?:-[A-Z]{2})?)(?:\/|$)/)?.[1]
  const featureHref = (href: string) => {
    if (href.startsWith('/auth')) return href
    return locale && locale !== 'en' ? `/${locale}${href}` : href
  }

  const { lowBandwidth, setLowBandwidth } = useConnectivity()

  return (
    <header className="border-b border-border bg-background sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo */}
        <Link href={locale ? `/${locale}` : '/'} className="flex items-center gap-2 group shrink-0">
          <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center shadow-sm group-hover:shadow-primary/20 transition-all">
            <Heart className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="font-bold text-xl tracking-tight text-foreground group-hover:text-primary transition-colors">
            ACCORD
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1">
          {primaryNav.map((item) => (
            <Button key={item.href} variant="ghost" asChild size="sm" className="font-medium">
              <Link href={featureHref(item.href)}>
                <item.icon className="w-4 h-4 mr-2 text-muted-foreground" />
                {item.label}
              </Link>
            </Button>
          ))}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="font-medium gap-1">
                <LayoutGrid className="w-4 h-4 mr-1 text-muted-foreground" />
                Resources
                <ChevronDown className="w-3 h-3 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-56 p-2">
              {resourceGroups.map((group, idx) => (
                <DropdownMenuGroup key={group.label}>
                  {idx > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold px-2 py-1.5">
                    {group.label}
                  </DropdownMenuLabel>
                  {group.items.map(([label, href]) => (
                    <DropdownMenuItem key={href} asChild>
                      <Link href={featureHref(href)} className="cursor-pointer w-full">
                        {label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 pr-2 border-r">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setLowBandwidth(!lowBandwidth)}
              className={`h-8 w-8 ${lowBandwidth ? "text-amber-600 bg-amber-50" : "text-muted-foreground"}`}
              title={lowBandwidth ? "Disable Low-Bandwidth Mode" : "Enable Low-Bandwidth Mode"}
            >
              {lowBandwidth ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
            </Button>
            <LanguageSwitcher />
          </div>

          <div className="hidden md:flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/auth/sign-in">Sign In</Link>
            </Button>
            <Button size="sm" asChild className="shadow-sm">
              <Link href="/auth/sign-up">Get Started</Link>
            </Button>
          </div>

          {/* Mobile Menu */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="lg:hidden h-9 w-9" aria-label="Open navigation">
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 p-0 flex flex-col">
              <SheetHeader className="p-6 border-b text-left">
                <SheetTitle className="flex items-center gap-2">
                  <Heart className="w-5 h-5 text-primary" />
                  ACCORD
                </SheetTitle>
              </SheetHeader>
              <nav className="flex-1 overflow-y-auto p-4">
                <div className="space-y-6">
                  {resourceGroups.map((group) => (
                    <div key={group.label} className="space-y-3">
                      <h4 className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold px-2">
                        {group.label}
                      </h4>
                      <div className="grid gap-1">
                        {group.items.map(([label, href]) => (
                          <Link
                            key={href}
                            href={featureHref(href)}
                            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium hover:bg-muted transition-colors"
                          >
                            {label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </nav>
              <div className="p-6 border-t bg-muted/30 grid gap-3">
                <Button variant="outline" asChild className="w-full">
                  <Link href="/auth/sign-in">Sign In</Link>
                </Button>
                <Button asChild className="w-full">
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
