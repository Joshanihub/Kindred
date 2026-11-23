import { BookOpen, ExternalLink, Globe, HeartHandshake, Search, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { listLegalProfessionals, listLegalResources } from '@/lib/db/legal-aid'
import { formatters } from '@/lib/formatters'
import { getLocale, getTranslations } from 'next-intl/server'

type Props = {
  searchParams: Promise<{ q?: string | string[] }>
}

export default async function LegalAidPage({ searchParams }: Props) {
  const query = await searchParams
  const q = typeof query.q === 'string' ? query.q : query.q?.[0] ?? ''
  const search = q.trim().toLocaleLowerCase()
  const [professionals, resources, resourceText, awarenessText, common, nav, locale] = await Promise.all([
    listLegalProfessionals({ search: search || undefined, limit: 100 }),
    listLegalResources({ search: search || undefined, limit: 50 }),
    getTranslations('resources'),
    getTranslations('awareness'),
    getTranslations('common'),
    getTranslations('nav'),
    getLocale(),
  ])

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10 sm:py-12">
      <header className="mb-8 flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-semibold text-foreground">
            <ShieldCheck className="h-7 w-7 text-primary" aria-hidden="true" />
            {resourceText('legal_aid')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{resourceText('subtitle')}</p>
        </div>
        <form method="get" className="flex w-full gap-2 sm:max-w-md">
          <label className="sr-only" htmlFor="legal-aid-search">{resourceText('search_placeholder')}</label>
          <Input
            id="legal-aid-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={resourceText('search_placeholder')}
            className="min-w-0"
          />
          <Button type="submit" size="icon" aria-label={common('search')} title={common('search')}>
            <Search className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section aria-labelledby="legal-professionals-title">
          <div className="mb-4 flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 id="legal-professionals-title" className="text-xl font-semibold">{nav('mentor')}</h2>
          </div>
          {professionals.length === 0 ? (
            <p className="border-y border-dashed border-border py-8 text-sm text-muted-foreground">
              {resourceText('no_resources')}
            </p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {professionals.map((professional) => (
                <li key={professional.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-medium">{professional.public_name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{professional.specialization}</p>
                    </div>
                    <Badge variant="secondary" className="shrink-0 gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {awarenessText('verified')}
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      {professional.country_of_practice}
                    </span>
                    {professional.languages_spoken.length > 0 && (
                      <span>{professional.languages_spoken.join(', ')}</span>
                    )}
                  </div>
                  {professional.public_contact_url && (
                    <a
                      href={professional.public_contact_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {common('contact')}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="legal-resources-title">
          <div className="mb-4 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 id="legal-resources-title" className="text-xl font-semibold">{resourceText('title')}</h2>
          </div>
          {resources.length === 0 ? (
            <p className="border-y border-dashed border-border py-8 text-sm text-muted-foreground">
              {resourceText('no_resources')}
            </p>
          ) : (
            <div className="space-y-3">
              {resources.map((resource) => (
                <Card key={resource.id} className="rounded-md shadow-none">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="outline">{resource.resource_type.replace('_', ' ')}</Badge>
                      <time className="text-xs text-muted-foreground" dateTime={resource.published_at}>
                        {formatters.date(locale, resource.published_at)}
                      </time>
                    </div>
                    <CardTitle className="text-lg leading-snug">{resource.title}</CardTitle>
                    <p className="text-xs text-muted-foreground">{resource.source_name}</p>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="line-clamp-4 whitespace-pre-line text-sm leading-6 text-muted-foreground">
                      {resource.summary || resource.content}
                    </p>
                    <a
                      href={resource.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {resourceText('view_resource')}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}