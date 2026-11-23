import { BadgeCheck, ExternalLink, Globe, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getAwarenessUpdates } from '@/lib/db/awareness-updates'
import { formatters } from '@/lib/formatters'
import { Link } from '@/lib/navigation'
import { getLocale, getTranslations } from 'next-intl/server'

type Props = {
  searchParams: Promise<{ q?: string | string[] }>
}

export default async function AwarenessPage({ searchParams }: Props) {
  const query = await searchParams
  const q = typeof query.q === 'string' ? query.q : query.q?.[0] ?? ''
  const search = q.trim().toLocaleLowerCase()
  const [updates, t, common, locale] = await Promise.all([
    getAwarenessUpdates({ limit: 50 }),
    getTranslations('awareness'),
    getTranslations('common'),
    getLocale(),
  ])
  const filteredUpdates = search
    ? updates.filter((update) => (
        update.title.toLocaleLowerCase().includes(search)
        || update.summary?.toLocaleLowerCase().includes(search)
        || update.content.toLocaleLowerCase().includes(search)
        || update.cause?.name.toLocaleLowerCase().includes(search)
      ))
    : updates

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10 sm:py-12">
      <header className="mb-8 flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-semibold text-foreground">
            <Globe className="h-7 w-7 text-primary" aria-hidden="true" />
            {t('title')}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <form method="get" className="flex w-full gap-2 sm:max-w-md">
          <label className="sr-only" htmlFor="awareness-search">{common('search')}</label>
          <Input
            id="awareness-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={common('search')}
            className="min-w-0"
          />
          <Button type="submit" size="icon" aria-label={common('search')} title={common('search')}>
            <Search className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>
      </header>

      {filteredUpdates.length === 0 ? (
        <div className="border-y border-dashed border-border py-12 text-center">
          <Globe className="mx-auto mb-3 h-7 w-7 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">{t('no_updates')}</p>
          {q && (
            <Link href="/awareness" className="mt-3 inline-flex text-sm text-primary underline-offset-4 hover:underline">
              {common('clear_search')}
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredUpdates.map((update) => (
            <Card key={update.id} className="rounded-md shadow-none">
              <CardHeader className="pb-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  {update.cause && <Badge variant="outline">{update.cause.name}</Badge>}
                  <Badge variant="secondary" className="gap-1">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('verified')}
                  </Badge>
                </div>
                <CardTitle className="text-xl leading-snug">{update.title}</CardTitle>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {update.source_name && (
                    <span className="flex gap-1">
                      <span>{t('source')}</span>
                      <span>{update.source_name}</span>
                    </span>
                  )}
                  <time dateTime={update.published_at ?? update.created_at}>
                    {formatters.date(locale, update.published_at ?? update.created_at)}
                  </time>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">
                  {update.summary || update.content}
                </p>
                {update.impact_metric && (
                  <p className="flex flex-wrap gap-1 border-l-2 border-primary pl-3 text-sm">
                    <span className="font-medium">{t('estimated_impact')}</span>
                    <span className="text-muted-foreground">{update.impact_metric}</span>
                  </p>
                )}
                {update.source_url && (
                  <a
                    href={update.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {t('learn_more')}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}