'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Newspaper, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createClient } from '@/lib/supabase/client'
import { Link } from '@/lib/navigation'

type Article = {
  id: string
  title: string
  content: string
  language_code: string
  article_url?: string | null
  published_date: string
  misinformation_flag: boolean
  flagged_reason?: string | null
}

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export default function NewsPage() {
  const t = useTranslations('news')
  const common = useTranslations('common')
  const [articles, setArticles] = useState<Article[]>([])
  const [language, setLanguage] = useState('en')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadArticles()
  }, [language])

  async function loadArticles() {
    try {
      const response = await fetch(`/api/news?language=${encodeURIComponent(language)}`, { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || common('error_loading_data') || 'Failed to load news')
      setArticles(data.articles || [])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : common('error_loading_data') || 'Failed to load news')
    }
  }

  async function postArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    try {
      const token = await getAccessToken()
      if (!token) throw new Error(common('sign_in_required') || 'Sign in before publishing news.')

      const form = new FormData(event.currentTarget)
      const response = await fetch('/api/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: 'post_article',
          title: String(form.get('title') || ''),
          content: String(form.get('content') || ''),
          language_code: String(form.get('language_code') || 'en'),
          article_url: form.get('article_url') ? String(form.get('article_url')) : null,
          published_date: new Date().toISOString(),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || common('submit_failed') || 'Failed to post article')
      event.currentTarget.reset()
      setMessage(t('article_published') || 'Verified article published.')
      await loadArticles()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : common('submit_failed') || 'Failed to post article')
    } finally {
      setSubmitting(false)
    }
  }

  async function flagArticle(articleId: string) {
    const reason = window.prompt(t('flag_prompt') || 'Why should this article be flagged?')
    if (!reason) return
    const token = await getAccessToken()
    if (!token) {
      setMessage(common('sign_in_required') || 'Sign in before flagging misinformation.')
      return
    }

    const response = await fetch('/api/news', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'flag_misinformation', article_id: articleId, flagged_reason: reason }),
    })
    const data = await response.json()
    setMessage(response.ok ? (t('article_flagged') || 'Article flagged.') : data.error || common('error_loading_data'))
    await loadArticles()
  }

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold">
            <Newspaper className="h-8 w-8 text-blue-700" />
            {t('title')}
          </h1>
          <p className="text-muted-foreground">{t('subtitle')}</p>
        </div>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <div className="flex items-end gap-3">
              <div className="space-y-2">
                <Label htmlFor="language">{t('language_label')}</Label>
                <Input id="language" value={language} onChange={(event) => setLanguage(event.target.value)} className="w-28" />
              </div>
              <Button variant="outline" onClick={loadArticles}>{t('refresh')}</Button>
            </div>

            {articles.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">{t('no_articles')}</Card>
            ) : (
              <div className="grid gap-4">
                {articles.map((article) => (
                  <Card key={article.id} className="p-6">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-bold">{article.title}</h2>
                        <p className="text-xs text-muted-foreground">{new Date(article.published_date).toLocaleString()}</p>
                      </div>
                      <ShieldCheck className="h-5 w-5 shrink-0 text-green-700" />
                    </div>
                    <p className="mb-4 text-sm text-muted-foreground">{article.content}</p>
                    <div className="flex flex-wrap gap-2">
                      {article.article_url && <Button asChild size="sm" variant="outline"><a href={article.article_url} target="_blank" rel="noreferrer">{t('source_label')}</a></Button>}
                      <Button size="sm" variant="outline" onClick={() => flagArticle(article.id)}>
                        <ShieldAlert className="mr-2 h-4 w-4" />
                        {t('flag_label')}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <Card className="p-6">
            <h2 className="mb-4 text-xl font-bold">{t('publish_title')}</h2>
            <form onSubmit={postArticle} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">{t('article_title_label')}</Label>
                <Input id="title" name="title" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="language_code">{t('language_label')}</Label>
                <Input id="language_code" name="language_code" defaultValue="en" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="article_url">{t('source_url_label')}</Label>
                <Input id="article_url" name="article_url" type="url" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="content">{t('content_label')}</Label>
                <Textarea id="content" name="content" rows={8} required />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? t('publishing') : t('publish_button')}</Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  )
}
