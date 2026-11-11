'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Shield, Zap, Globe, Users, Heart, BarChart3, Lock, MessageSquare } from 'lucide-react'
import { Link } from '@/lib/navigation'
import { TranslatedText } from '@/components/translated-text'

export default function PlatformPage() {
  const t = useTranslations('platform')

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative py-20 md:py-32 overflow-hidden border-b">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl space-y-6">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground">
              {t('hero_title')}
            </h1>
            <p className="text-xl text-muted-foreground leading-relaxed">
              {t('hero_subtitle')}
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <Button size="lg" asChild>
                <Link href="/auth/sign-up">{t('cta_start')}</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/awareness">{t('realtime_title')}</Link>
              </Button>
            </div>
          </div>
        </div>
        <div className="absolute top-1/2 right-0 -translate-y-1/2 w-1/3 h-full bg-gradient-to-l from-primary/5 to-transparent hidden lg:block" />
      </section>

      {/* Core Technology */}
      <section className="py-24 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
            <h2 className="text-3xl font-bold">{t('tech_title')}</h2>
            <p className="text-muted-foreground">{t('tech_subtitle')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="bg-background border-none shadow-sm">
              <CardContent className="pt-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-bold">{t('verifiable_title')}</h3>
                <p className="text-sm text-muted-foreground">{t('verifiable_desc')}</p>
              </CardContent>
            </Card>

            <Card className="bg-background border-none shadow-sm">
              <CardContent className="pt-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <Lock className="w-6 h-6 text-secondary" />
                </div>
                <h3 className="text-xl font-bold">{t('privacy_title')}</h3>
                <p className="text-sm text-muted-foreground">{t('privacy_desc')}</p>
              </CardContent>
            </Card>

            <Card className="bg-background border-none shadow-sm">
              <CardContent className="pt-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center">
                  <Zap className="w-6 h-6 text-accent" />
                </div>
                <h3 className="text-xl font-bold">{t('realtime_title')}</h3>
                <p className="text-sm text-muted-foreground">{t('realtime_desc')}</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* The Ecosystem */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="space-y-8">
              <h2 className="text-4xl font-bold tracking-tight">{t('ecosystem_title')}</h2>
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Globe className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h4 className="font-bold">{t('global_reach')}</h4>
                    <p className="text-muted-foreground text-sm">{t('global_desc')}</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="shrink-0 w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center">
                    <Heart className="w-5 h-5 text-secondary" />
                  </div>
                  <div>
                    <h4 className="font-bold">{t('verified_contributions')}</h4>
                    <p className="text-muted-foreground text-sm">{t('verified_desc')}</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="shrink-0 w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h4 className="font-bold">{t('safe_comm')}</h4>
                    <p className="text-muted-foreground text-sm">{t('safe_desc')}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="relative">
              <div className="aspect-square rounded-3xl bg-gradient-to-br from-primary/20 via-secondary/20 to-accent/20 p-8 flex items-center justify-center">
                <div className="grid grid-cols-2 gap-4 w-full">
                  <div className="bg-background rounded-2xl p-6 shadow-xl space-y-2">
                    <Users className="w-8 h-8 text-primary" />
                    <p className="text-2xl font-bold"><TranslatedText messageKey="ui_text.text_01dd3cde2b15" /></p>
                    <p className="text-xs text-muted-foreground">{t('stat_members')}</p>
                  </div>
                  <div className="bg-background rounded-2xl p-6 shadow-xl space-y-2 translate-y-8">
                    <Globe className="h-8 w-8 text-secondary" />
                    <p className="text-2xl font-bold"><TranslatedText messageKey="ui_text.text_04c29264bbfe" /></p>
                    <p className="text-xs text-muted-foreground">{t('stat_countries')}</p>
                  </div>
                  <div className="bg-background rounded-2xl p-6 shadow-xl space-y-2">
                    <Shield className="h-8 w-8 text-accent" />
                    <p className="text-2xl font-bold"><TranslatedText messageKey="ui_text.text_fae31ecec0fc" /></p>
                    <p className="text-xs text-muted-foreground">{t('stat_campaigns')}</p>
                  </div>
                  <div className="bg-background rounded-2xl p-6 shadow-xl space-y-2 translate-y-8">
                    <Zap className="h-8 w-8 text-primary" />
                    <p className="text-2xl font-bold"><TranslatedText messageKey="ui_text.text_41be70d5aa84" /></p>
                    <p className="text-xs text-muted-foreground">{t('stat_aid')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary text-primary-foreground py-24">
        <div className="container mx-auto px-4 text-center space-y-8">
          <h2 className="text-3xl md:text-5xl font-bold">{t('cta_join')}</h2>
          <div className="flex justify-center gap-4">
            <Button size="lg" variant="secondary" asChild>
              <Link href="/auth/sign-up">{t('cta_start')}</Link>
            </Button>
            <Button size="lg" variant="outline" className="bg-transparent text-primary-foreground border-primary-foreground hover:bg-primary-foreground hover:text-primary" asChild>
              <Link href="/contact">{t('cta_partner')}</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
