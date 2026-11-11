'use client'

import { useState, useMemo, useEffect } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Globe, Check, Search } from 'lucide-react'
import { usePathname, useRouter } from '@/lib/navigation'
import { TranslatedText } from '@/components/translated-text'

const languageNames: Record<string, string> = {
  'en': 'English', 'es': 'Español', 'fr': 'Français', 'de': 'Deutsch', 'it': 'Italiano',
  'pt': 'Português', 'pl': 'Polski', 'nl': 'Nederlands', 'el': 'Ελληνικά', 'cs': 'Čeština',
  'sv': 'Svenska', 'no': 'Norsk', 'da': 'Dansk', 'eu': 'Euskara', 'ca': 'Català', 'gl': 'Galego',
  'zh-CN': '简体中文', 'zh-TW': '繁體中文', 'ja': '日本語', 'ko': '한국어', 'hi': 'हिन्दी',
  'bn': 'বাংলা', 'th': 'ไทย', 'vi': 'Tiếng Việt', 'id': 'Bahasa Indonesia', 'fil': 'Filipino',
  'my': 'မြန်မာ', 'km': 'ខ្មែរ', 'lo': 'ລາວ', 'si': 'සිංහල', 'ta': 'தமிழ்', 'te': 'తెలుగు',
  'mr': 'मराठी', 'tl': 'Tagalog', 'ms': 'Bahasa Melayu', 'pa': 'ਪੰਜਾਬੀ', 'gu': 'ગુજરાતી',
  'kn': 'ಕನ್ನಡ', 'ml': 'മലയാളം', 'ar': 'العربية', 'ar-EG': 'العربية (مصر)',
  'ar-SA': 'العربية (السعودية)', 'ar-AE': 'العربية (الإمارات)', 'ar-MA': 'العربية (المغرب)',
  'he': 'עברית', 'fa': 'فارسی', 'tr': 'Türkçe', 'ur': 'اردو', 'sw': 'Kiswahili', 'am': 'አማርኛ',
  'so': 'Soomaali', 'ny': 'Chichewa', 'ru': 'Русский', 'uk': 'Українська', 'ro': 'Română',
  'hu': 'Magyar', 'hr': 'Hrvatski', 'qu': 'Runasimi', 'ay': 'Aymar aru', 'gn': 'Avañe\'ẽ'
}

const regions = {
  'European': ['en', 'es', 'fr', 'de', 'it', 'pt', 'pl', 'nl', 'el', 'cs', 'sv', 'no', 'da', 'eu', 'ca', 'gl'],
  'Asian': ['zh-CN', 'zh-TW', 'ja', 'ko', 'hi', 'bn', 'th', 'vi', 'id', 'fil', 'my', 'km', 'lo', 'si', 'ta', 'te', 'mr', 'tl', 'ms', 'pa', 'gu', 'kn', 'ml'],
  'Middle East & Africa': ['ar', 'ar-EG', 'ar-SA', 'ar-AE', 'ar-MA', 'he', 'fa', 'tr', 'ur', 'sw', 'am', 'so', 'ny'],
  'Other': ['ru', 'uk', 'ro', 'hu', 'hr', 'qu', 'ay', 'gn']
}

export function LanguageSwitcher() {
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const t = useTranslations('common')
  const [search, setSearch] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    document.cookie = `locale=${locale}; path=/; max-age=31536000`
  }, [locale])

  const handleChangeLanguage = (newLocale: string) => {
    // Persist choice locally
    try {
      localStorage.setItem('locale', newLocale)
    } catch (error) {
      console.error('Failed to persist the selected language:', error)
    }
    
    setIsOpen(false)
    router.push(pathname, { locale: newLocale })
  }

  const filteredRegions = useMemo(() => {
    const term = search.toLowerCase()
    if (!term) return regions
    
    return Object.fromEntries(
      Object.entries(regions).flatMap(([region, codes]) => {
        const matched = codes.filter(c =>
          (languageNames[c] || '').toLowerCase().includes(term) ||
          c.toLowerCase().includes(term)
        )
        return matched.length > 0 ? [[region, matched]] : []
      }),
    )
  }, [search])

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 h-9 px-3">
          <Globe className="h-4 w-4" />
          <span className="hidden sm:inline">{languageNames[locale] || locale.toUpperCase()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-h-[70vh] flex flex-col p-0 shadow-2xl">
        <div className="p-2 border-b sticky top-0 bg-background/95 backdrop-blur z-10">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input 
              placeholder={t('search') + '...'} 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-xs bg-muted/50 focus-visible:ring-1"
            />
          </div>
        </div>
        
        <div className="overflow-y-auto p-1 flex-1">
          {Object.entries(filteredRegions).map(([region, codes], idx) => (
            <DropdownMenuGroup key={region}>
              {idx > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold px-2 py-1.5">
                {region}
              </DropdownMenuLabel>
              {codes.map((code) => (
                <DropdownMenuItem
                  key={code}
                  className={`flex items-center justify-between py-1.5 px-3 text-sm cursor-pointer transition-colors ${
                    locale === code ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-muted'
                  }`}
                  onClick={() => handleChangeLanguage(code)}
                >
                  <span className={locale === code ? 'font-semibold' : ''}>{languageNames[code] || code.toUpperCase()}</span>
                  {locale === code && <Check className="h-4 w-4" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ))}
          {Object.keys(filteredRegions).length === 0 && (
            <div className="p-4 text-center text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_dc547064c9fd" /></div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
