'use client'

import { useTranslations } from 'next-intl'
import { Card, CardContent } from '@/components/ui/card'
import { Heart, ShieldCheck, Users, Globe } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { TranslatedText } from '@/components/translated-text'

export default function AboutPage() {
  const t = useTranslations('about')

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <section className="py-24 border-b">
        <div className="container mx-auto px-4 text-center space-y-6">
          <Badge variant="outline" className="px-4 py-1 text-primary border-primary/20 bg-primary/5">{t('mission_badge')}</Badge>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight">{t('hero_title')}</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            {t('hero_subtitle')}
          </p>
        </div>
      </section>

      {/* Philosophy */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <div className="space-y-6">
              <h2 className="text-3xl font-bold">{t('why_accord')}</h2>
              <p className="text-muted-foreground leading-relaxed">
                {t('philosophy_p1')}
              </p>
              <p className="text-muted-foreground leading-relaxed">
                {t('philosophy_p2')}
              </p>
              <div className="grid grid-cols-2 gap-4 pt-4">
                <div className="space-y-1">
                  <p className="text-3xl font-bold text-primary"><TranslatedText messageKey="ui_text.text_fae31ecec0fc" /></p>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest">{t('stat_partners')}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-3xl font-bold text-secondary"><TranslatedText messageKey="ui_text.text_67fcfaddec41" /></p>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest">{t('stat_fees')}</p>
                </div>
              </div>
            </div>
            <div className="bg-muted rounded-3xl aspect-video flex items-center justify-center p-12 overflow-hidden relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10" />
              <Heart className="w-32 h-32 text-primary/20 animate-pulse" />
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-24 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold">{t('values_title')}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: ShieldCheck, title: t('value1_title'), text: t('value1_desc') },
              { icon: Globe, title: t('value2_title'), text: t('value2_desc') },
              { icon: Users, title: t('value3_title'), text: t('value3_desc') }
            ].map((value, i) => (
              <Card key={i} className="border-none shadow-sm">
                <CardContent className="pt-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                    <value.icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-xl font-bold">{value.title}</h3>
                  <p className="text-sm text-muted-foreground">{value.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
