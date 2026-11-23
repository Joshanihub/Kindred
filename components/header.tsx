'use client'

import { Link } from '@/lib/navigation'
import { Heart, Menu, WifiOff, Wifi, ChevronDown, LayoutGrid, Zap, Globe } from 'lucide-react'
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
import { useTranslations } from 'next-intl'
import { TranslatedText } from '@/components/translated-text'

const primaryNav = [
  { key: 'crisis', href: '/crisis', icon: Zap },
  { key: 'awareness', href: '/awareness', icon: Globe },
]

const resourceGroups = [
  {
    key: 'support_services',
    items: [
      ['supplies', '/supply-hub'],
      ['family_safety', '/family-safety'],
      ['medical_aid', '/medical'],
      ['legal_aid', '/legal-aid'],
    ],
  },
  {
    key: 'empowerment',
    items: [
      ['skills_training', '/skills'],
      ['translations', '/translations'],
    ],
  },
  {
    key: 'platform',
    items: [
      ['impact_tracking', '/impact'],
    ],
  },
]

export function Header() {
  const t = useTranslations('nav')
  const auth = useTranslations('auth')
  const common = useTranslations('common')
  const resources = useTranslations('resources')

  const { lowBandwidth, setLowBandwidth } = useConnectivity()

  return (
    <header className="border-b border-border bg-background sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 group shrink-0">
          <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center shadow-sm group-hover:shadow-primary/20 transition-all">
            <Heart className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="font-bold text-xl tracking-tight text-foreground group-hover:text-primary transition-colors"><TranslatedText messageKey="ui_text.text_316afa7be820" /></span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1">
          {primaryNav.map((item) => (
            <Button key={item.href} variant="ghost" asChild size="sm" className="font-medium">
              <Link href={item.href}>
                <item.icon className="w-4 h-4 mr-2 text-muted-foreground" />
                {t(item.key)}
              </Link>
            </Button>
          ))}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="font-medium gap-1">
                <LayoutGrid className="w-4 h-4 mr-1 text-muted-foreground" />
                {t('resources')}
                <ChevronDown className="w-3 h-3 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-56 p-2">
              {resourceGroups.map((group, idx) => (
                <DropdownMenuGroup key={group.key}>
                  {idx > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold px-2 py-1.5">
                    {resources(group.key)}
                  </DropdownMenuLabel>
                  {group.items.map(([key, href]) => (
                    <DropdownMenuItem key={href} asChild>
                      <Link href={href} className="cursor-pointer w-full">
                        {resources(key)}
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
              title={lowBandwidth ? common('disable_low_bandwidth') : common('enable_low_bandwidth')}
            >
              {lowBandwidth ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
            </Button>
            <LanguageSwitcher />
          </div>

          <div className="hidden md:flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/auth/sign-in">{auth('sign_in')}</Link>
            </Button>
            <Button size="sm" asChild className="shadow-sm">
              <Link href="/auth/sign-up">{auth('sign_up')}</Link>
            </Button>
          </div>

          {/* Mobile Menu */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="lg:hidden h-9 w-9" aria-label={common('open_navigation')}>
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-80 p-0 flex flex-col">
              <SheetHeader className="p-6 border-b text-left">
                <SheetTitle className="flex items-center gap-2">
                  <Heart className="w-5 h-5 text-primary" /><TranslatedText messageKey="ui_text.text_316afa7be820" /></SheetTitle>
              </SheetHeader>
              <nav className="flex-1 overflow-y-auto p-4">
                <div className="space-y-6">
                  <div className="grid gap-1">
                    {primaryNav.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium hover:bg-muted transition-colors"
                      >
                        <item.icon className="h-4 w-4" aria-hidden="true" />
                        {t(item.key)}
                      </Link>
                    ))}
                  </div>
                  {resourceGroups.map((group) => (
                    <div key={group.key} className="space-y-3">
                      <h4 className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold px-2">
                        {resources(group.key)}
                      </h4>
                      <div className="grid gap-1">
                        {group.items.map(([key, href]) => (
                          <Link
                            key={href}
                            href={href}
                            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium hover:bg-muted transition-colors"
                          >
                            {resources(key)}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </nav>
              <div className="p-6 border-t bg-muted/30 grid gap-3">
                <Button variant="outline" asChild className="w-full">
                  <Link href="/auth/sign-in">{auth('sign_in')}</Link>
                </Button>
                <Button asChild className="w-full">
                  <Link href="/auth/sign-up">{auth('sign_up')}</Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
