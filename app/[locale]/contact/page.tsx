'use client'

import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Mail, MessageSquare, Globe, AlertCircle } from 'lucide-react'
import { TranslatedText } from '@/components/translated-text'

export default function ContactPage() {
  const t = useTranslations('contact')
  const common = useTranslations('common')

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-20">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16">
          <div className="space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold tracking-tight">{t('title')}</h1>
              <p className="text-xl text-muted-foreground">
                {t('subtitle')}
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h4 className="font-bold">{t('inquiries_title')}</h4>
                  <p className="text-muted-foreground text-sm"><TranslatedText messageKey="ui_text.text_09749f5c45ad" /></p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5 text-secondary" />
                </div>
                <div>
                  <h4 className="font-bold">{t('support_title')}</h4>
                  <p className="text-muted-foreground text-sm">{t('support_desc')}</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <h4 className="font-bold">{t('media_title')}</h4>
                  <p className="text-muted-foreground text-sm"><TranslatedText messageKey="ui_text.text_4d38122de4ff" /></p>
                </div>
              </div>
            </div>
          </div>

          <Card className="shadow-xl border-none">
            <CardHeader className="bg-primary text-primary-foreground rounded-t-xl">
              <CardTitle>{t('form_title')}</CardTitle>
              <CardDescription className="text-primary-foreground/80">{common('error')}</CardDescription>
            </CardHeader>
            <CardContent className="p-8">
              <div className="text-center py-12 space-y-4" role="alert">
                <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
                  <AlertCircle className="w-10 h-10 text-amber-700" />
                </div>
                <h3 className="text-2xl font-bold">{t('form_title')}</h3>
                <p className="text-muted-foreground">{common('error')}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
