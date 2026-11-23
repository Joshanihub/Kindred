import Image from 'next/image'
import { Heart, Search, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { getCampaigns } from '@/lib/db/campaigns'
import { formatters } from '@/lib/formatters'
import { Link } from '@/lib/navigation'
import { getLocale, getTranslations } from 'next-intl/server'

type Props = {
  searchParams: Promise<{ q?: string | string[] }>
}

export default async function CampaignsPage({ searchParams }: Props) {
  const query = await searchParams
  const q = typeof query.q === 'string' ? query.q : query.q?.[0] ?? ''
  const search = q.trim().toLocaleLowerCase()
  const [campaigns, t, common, locale] = await Promise.all([
    getCampaigns({ status: 'active' }),
    getTranslations('campaigns'),
    getTranslations('common'),
    getLocale(),
  ])
  const filteredCampaigns = search
    ? campaigns.filter((campaign) => (
        campaign.title.toLocaleLowerCase().includes(search)
        || campaign.description?.toLocaleLowerCase().includes(search)
      ))
    : campaigns

  return (
    <div className="container mx-auto max-w-7xl px-4 py-10 sm:py-12">
      <header className="mb-8 flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-semibold text-foreground">
            <Heart className="h-7 w-7 text-primary" aria-hidden="true" />
            {t('title')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <form method="get" className="flex w-full gap-2 sm:max-w-md">
          <label className="sr-only" htmlFor="campaign-search">{common('search')}</label>
          <Input
            id="campaign-search"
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

      {filteredCampaigns.length === 0 ? (
        <div className="border-y border-dashed border-border py-12 text-center">
          <Heart className="mx-auto mb-3 h-7 w-7 text-muted-foreground" aria-hidden="true" />
          <h2 className="text-lg font-semibold">{t('no_campaigns')}</h2>
          {q && (
            <Link href="/campaigns" className="mt-2 inline-flex text-sm text-primary underline-offset-4 hover:underline">
              {common('clear_search')}
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCampaigns.map((campaign) => {
            const progress = campaign.goal_amount
              ? Math.min(100, (campaign.raised_amount / campaign.goal_amount) * 100)
              : 0

            return (
              <Card key={campaign.id} className="flex flex-col overflow-hidden rounded-md shadow-none">
                <div className="relative aspect-[16/9] bg-muted">
                  {campaign.image_url ? (
                    <Image
                      src={campaign.image_url}
                      alt={campaign.title}
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      <Heart className="h-8 w-8 opacity-40" aria-hidden="true" />
                    </div>
                  )}
                  {campaign.cause && (
                    <Badge className="absolute right-3 top-3 max-w-[80%] truncate bg-background/95 text-foreground">
                      {campaign.cause.name}
                    </Badge>
                  )}
                </div>

                <CardHeader className="flex-1 pb-3">
                  {campaign.verified_source && (
                    <p className="text-xs text-muted-foreground">{t('verified_by')} {campaign.verified_source}</p>
                  )}
                  <CardTitle className="line-clamp-2 text-lg leading-snug">{campaign.title}</CardTitle>
                  <CardDescription className="line-clamp-3">{campaign.description}</CardDescription>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">
                      {formatters.currency(locale, campaign.raised_amount / 100)} {t('raised')}
                    </span>
                    {campaign.goal_amount !== null && (
                      <span className="text-right text-xs text-muted-foreground">
                        {t('raised_of')} {formatters.currency(locale, campaign.goal_amount / 100)}
                      </span>
                    )}
                  </div>
                  {campaign.goal_amount !== null && <Progress value={progress} className="h-2" />}
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatters.number(locale, campaign.donation_count)} {t('donors')}
                  </p>
                </CardContent>

                <CardFooter className="grid grid-cols-2 gap-2 border-t border-border pt-4">
                  <Button variant="outline" asChild>
                    <Link href={`/campaigns/${campaign.slug}`}>{common('details')}</Link>
                  </Button>
                  <Button asChild>
                    <Link href={`/donate/${campaign.id}`}>{t('donate_now')}</Link>
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
