import Image from 'next/image'
import { ArrowLeft, CalendarDays, Heart, Users } from 'lucide-react'
import { notFound } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { getCampaigns } from '@/lib/db/campaigns'
import { formatters } from '@/lib/formatters'
import { Link } from '@/lib/navigation'
import { getLocale, getTranslations } from 'next-intl/server'

type Props = {
  params: Promise<{ slug: string }>
}

export default async function CampaignDetailPage({ params }: Props) {
  const { slug } = await params
  const [campaigns, t, common, locale] = await Promise.all([
    getCampaigns({ status: 'all', slug }),
    getTranslations('campaigns'),
    getTranslations('common'),
    getLocale(),
  ])
  const campaign = campaigns[0]
  if (!campaign) notFound()

  const progress = campaign.goal_amount
    ? Math.min(100, (campaign.raised_amount / campaign.goal_amount) * 100)
    : 0

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10 sm:py-12">
      <Button variant="ghost" asChild className="mb-6 -ml-3">
        <Link href="/campaigns">
          <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
          {t('title')}
        </Link>
      </Button>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <article className="min-w-0">
          {campaign.image_url && (
            <div className="relative mb-6 aspect-[16/9] overflow-hidden rounded-md bg-muted">
              <Image
                src={campaign.image_url}
                alt={campaign.title}
                fill
                unoptimized
                priority
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="object-cover"
              />
            </div>
          )}
          <header className="border-b border-border pb-6">
            {campaign.cause && <Badge variant="outline" className="mb-3">{campaign.cause.name}</Badge>}
            <h1 className="text-3xl font-semibold leading-tight text-foreground sm:text-4xl">{campaign.title}</h1>
            {campaign.verified_source && (
              <p className="mt-3 text-sm text-muted-foreground">{t('verified_by')} {campaign.verified_source}</p>
            )}
            {campaign.organization && (
              <p className="mt-1 text-sm text-muted-foreground">{campaign.organization}</p>
            )}
          </header>

          <section className="py-6" aria-labelledby="campaign-description-title">
            <h2 id="campaign-description-title" className="mb-3 text-lg font-semibold">{common('about')}</h2>
            <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">
              {campaign.long_description || campaign.description}
            </p>
          </section>
        </article>

        <aside>
          <Card className="rounded-md shadow-none lg:sticky lg:top-24">
            <CardHeader>
              <CardTitle className="text-base">{t('goal')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <p className="text-2xl font-semibold">
                  {formatters.currency(locale, campaign.raised_amount / 100)}
                </p>
                {campaign.goal_amount !== null && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t('raised_of')} {formatters.currency(locale, campaign.goal_amount / 100)} {t('goal')}
                  </p>
                )}
              </div>
              {campaign.goal_amount !== null && <Progress value={progress} className="h-2" />}
              <div className="space-y-3 border-t border-border pt-4 text-sm text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  {formatters.number(locale, campaign.donation_count)} {t('donors')}
                </p>
                {campaign.end_date && (
                  <p className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" aria-hidden="true" />
                    {t('ends')} {formatters.date(locale, campaign.end_date)}
                  </p>
                )}
              </div>
              <Button className="w-full" asChild>
                <Link href={`/donate/${campaign.id}`}>
                  <Heart className="mr-2 h-4 w-4" aria-hidden="true" />
                  {t('donate_now')}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}
