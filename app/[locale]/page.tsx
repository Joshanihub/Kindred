'use client'

import { useTranslations } from 'next-intl'
import { Link } from '@/lib/navigation'
import { Button } from '@/components/ui/button'
import { AlertCircle, Users, Heart, Globe, TrendingUp, Shield } from 'lucide-react'
import { TranslatedText } from '@/components/translated-text'

export default function Home() {
  const t = useTranslations('home')
  const nav = useTranslations('nav')
  const about = useTranslations('about')
  const auth = useTranslations('auth')

  return (
    <div className="min-h-screen flex flex-col bg-background">

      {/* Hero Section */}
      <section className="flex-1 container mx-auto px-4 py-20 md:py-32">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-block">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 text-accent border border-accent/20">
              <Globe className="w-4 h-4" />
              <span className="text-sm font-medium">{t('platform_badge') || 'Global Awareness Platform'}</span>
            </span>
          </div>

          <h1 className="text-5xl md:text-6xl font-bold text-balance text-foreground leading-tight">
            {t('hero_title_1') || 'Informed. Connected.'}
            <br />
            <span className="text-primary">{t('hero_title_2') || 'Doing Something Real.'}</span>
          </h1>

          <p className="text-xl text-muted-foreground text-balance max-w-2xl mx-auto">
            {t('subtitle')}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Button size="lg" asChild>
              <Link href="/awareness">
                <AlertCircle className="w-5 h-5 mr-2" />
                {t('cta_awareness')}
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/campaigns">
                <Heart className="w-5 h-5 mr-2" />
                {t('cta_campaigns')}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Three Pillars */}
      <section className="bg-card border-t border-b border-border py-16 md:py-24">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground">{t('pillars_title') || 'Three Pillars of Impact'}</h2>
            <p className="text-muted-foreground mt-2">{t('pillars_subtitle') || 'How ACCORD connects awareness to action to community'}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Awareness */}
            <div className="p-6 rounded-lg border border-border bg-background hover:border-primary transition-colors">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <AlertCircle className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-2">{t('pillar_awareness_title')}</h3>
              <p className="text-muted-foreground mb-4">
                {t('pillar_awareness_desc')}
              </p>
              <Link href="/awareness" className="text-primary font-semibold hover:underline inline-flex items-center gap-2">
                {nav('learn_more') || 'Learn more →'}
              </Link>
            </div>

            {/* Action */}
            <div className="p-6 rounded-lg border border-border bg-background hover:border-secondary transition-colors">
              <div className="w-12 h-12 rounded-lg bg-secondary/10 flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-secondary" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-2">{t('pillar_action_title')}</h3>
              <p className="text-muted-foreground mb-4">
                {t('pillar_action_desc')}
              </p>
              <Link href="/campaigns" className="text-secondary font-semibold hover:underline inline-flex items-center gap-2">
                {nav('take_action') || 'Take action →'}
              </Link>
            </div>

            {/* Community */}
            <div className="p-6 rounded-lg border border-border bg-background hover:border-accent transition-colors">
              <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mb-4">
                <Users className="w-6 h-6 text-accent" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-2">{t('pillar_community_title')}</h3>
              <p className="text-muted-foreground mb-4">
                {t('pillar_community_desc')}
              </p>
              <Link href="/community" className="text-accent font-semibold hover:underline inline-flex items-center gap-2">
                {nav('join_us') || 'Join us →'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-16 md:py-24">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground">{about('why_accord')}</h2>
            
            <div className="space-y-4">
              <div className="flex gap-4">
                <Shield className="w-6 h-6 text-primary flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-semibold text-foreground mb-1">{about('integrity')}</h4>
                  <p className="text-muted-foreground text-sm">{about('integrity_desc')}</p>
                </div>
              </div>

              <div className="flex gap-4">
                <TrendingUp className="w-6 h-6 text-secondary flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-semibold text-foreground mb-1">{t('track_impact_title') || 'Track Real Impact'}</h4>
                  <p className="text-muted-foreground text-sm">{t('track_impact_desc') || 'See exactly where your donations go and the tangible impact they create.'}</p>
                </div>
              </div>

              <div className="flex gap-4">
                <Users className="w-6 h-6 text-accent flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-semibold text-foreground mb-1">{about('safe_org')}</h4>
                  <p className="text-muted-foreground text-sm">{about('safe_org_desc')}</p>
                </div>
              </div>

              <div className="flex gap-4">
                <Globe className="w-6 h-6 text-primary flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-semibold text-foreground mb-1">{about('solidarity')}</h4>
                  <p className="text-muted-foreground text-sm">{about('solidarity_desc')}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-primary/10 via-secondary/10 to-accent/10 rounded-lg p-12 flex items-center justify-center min-h-96">
            <div className="text-center space-y-4">
              <div className="text-6xl font-bold text-primary/20"><TranslatedText messageKey="ui_text.text_38f64525a956" /></div>
              <p className="text-muted-foreground">{t('quote') || 'Real stories. Real impact. Real change.'}</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary text-primary-foreground py-16">
        <div className="container mx-auto px-4 text-center space-y-6">
          <h2 className="text-3xl md:text-4xl font-bold">{t('cta_title') || 'Ready to make a difference?'}</h2>
          <p className="text-lg text-primary-foreground/90 max-w-2xl mx-auto">
            {t('cta_subtitle') || 'Join thousands of people staying informed and taking action on the issues that matter.'}
          </p>
          <Button size="lg" variant="secondary" asChild>
            <Link href="/auth/sign-up">{auth('start_now') || 'Start Now'}</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
