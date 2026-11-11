'use client'

import { type FormEvent, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Mail, MessageSquare, Globe, Send, Loader2, CheckCircle2 } from 'lucide-react'
import { TranslatedText } from '@/components/translated-text'

export default function ContactPage() {
  const t = useTranslations('contact')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSent, setIsSent] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    // In production: await fetch('/api/contact', { method: 'POST', body: JSON.stringify(data) })
    await new Promise(resolve => setTimeout(resolve, 1500))
    setIsSubmitting(false)
    setIsSent(true)
  }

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
              <CardDescription className="text-primary-foreground/80">{t('form_subtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="p-8">
              {isSent ? (
                <div className="text-center py-12 space-y-4">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-10 h-10 text-green-600" />
                  </div>
                  <h3 className="text-2xl font-bold">{t('success_title')}</h3>
                  <p className="text-muted-foreground">{t('success_desc')}</p>
                  <Button variant="outline" onClick={() => setIsSent(false)}>{t('send_another')}</Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">{t('name_label')}</label>
                      <Input placeholder="Jane Doe" required />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">{t('email_label')}</label>
                      <Input type="email" placeholder="jane@example.com" required />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t('subject_label')}</label>
                    <Select required>
                      <SelectTrigger>
                        <SelectValue placeholder={t('subject_placeholder')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="partnership">{t('sub_partnership')}</SelectItem>
                        <SelectItem value="volunteer">{t('sub_volunteer')}</SelectItem>
                        <SelectItem value="verification">{t('sub_verification')}</SelectItem>
                        <SelectItem value="technical">{t('sub_technical')}</SelectItem>
                        <SelectItem value="other">{t('sub_other')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t('message_label')}</label>
                    <Textarea 
                      placeholder={t('message_placeholder')} 
                      className="min-h-[150px] resize-none"
                      required 
                    />
                  </div>

                  <Button type="submit" className="w-full h-12 text-lg shadow-lg" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        {t('submitting')}
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5 mr-2" />
                        {t('submit_button')}
                      </>
                    )}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
