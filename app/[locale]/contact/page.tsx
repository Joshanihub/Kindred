'use client'

import { type FormEvent, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Mail, MessageSquare, Globe, Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { TranslatedText } from '@/components/translated-text'

export default function ContactPage() {
  const t = useTranslations('contact')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [delivery, setDelivery] = useState<'stored' | 'email_sent' | 'email_failed' | null>(null)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: String(form.get('name') || ''),
          email: String(form.get('email') || ''),
          subject: String(form.get('subject') || 'other'),
          message: String(form.get('message') || ''),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to send message')
      setDelivery(data.delivery)
      setSent(true)
      event.currentTarget.reset()
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'Unable to send message')
    } finally {
      setSubmitting(false)
    }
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
              {sent ? (
                <div className="text-center py-12 space-y-4">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-10 h-10 text-green-600" />
                  </div>
                  <h3 className="text-2xl font-bold">{t('success_title')}</h3>
                  <p className="text-muted-foreground">
                    {delivery === 'email_sent'
                      ? 'Your message was delivered to the ACCORD team.'
                      : delivery === 'email_failed'
                        ? 'Your message was saved, but email delivery is currently unavailable.'
                        : 'Your message was saved for review.'}
                  </p>
                  <Button variant="outline" onClick={() => setSent(false)}>{t('send_another')}</Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {error && <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert"><AlertCircle className="mr-2 inline h-4 w-4" />{error}</div>}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><label className="text-sm font-medium">{t('name_label')}</label><Input name="name" minLength={2} required /></div>
                    <div className="space-y-2"><label className="text-sm font-medium">{t('email_label')}</label><Input name="email" type="email" required /></div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t('subject_label')}</label>
                    <Select name="subject" required>
                      <SelectTrigger><SelectValue placeholder={t('subject_placeholder')} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="partnership">{t('sub_partnership')}</SelectItem>
                        <SelectItem value="volunteer">{t('sub_volunteer')}</SelectItem>
                        <SelectItem value="verification">{t('sub_verification')}</SelectItem>
                        <SelectItem value="technical">{t('sub_technical')}</SelectItem>
                        <SelectItem value="other">{t('sub_other')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><label className="text-sm font-medium">{t('message_label')}</label><Textarea name="message" minLength={10} placeholder={t('message_placeholder')} className="min-h-[150px] resize-none" required /></div>
                  <Button type="submit" className="w-full h-12 text-lg shadow-lg" disabled={submitting}>
                    {submitting ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" />{t('submitting')}</> : <><Send className="w-5 h-5 mr-2" />{t('submit_button')}</>}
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
