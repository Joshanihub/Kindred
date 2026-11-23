import { CalendarDays, MapPin, Users } from 'lucide-react'
import { notFound } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { VolunteerRegisterButton } from '@/components/volunteer-register-button'
import { getVolunteerEvents } from '@/lib/db/volunteers'
import { formatters } from '@/lib/formatters'
import { Link } from '@/lib/navigation'
import { getLocale, getTranslations } from 'next-intl/server'

type Props = {
  params: Promise<{ id: string }>
}

export default async function VolunteerEventPage({ params }: Props) {
  const { id } = await params
  const [events, t, common, locale] = await Promise.all([
    getVolunteerEvents({ eventId: id }),
    getTranslations('volunteer'),
    getTranslations('common'),
    getLocale(),
  ])
  const event = events[0]
  if (!event) notFound()

  const slots = Math.max(0, event.needed_volunteers - event.confirmed_volunteers)

  return (
    <div className="container mx-auto max-w-5xl px-4 py-10 sm:py-12">
      <Button asChild variant="ghost" className="mb-6 -ml-3">
        <Link href="/volunteer">{t('title')}</Link>
      </Button>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <article className="min-w-0">
          <header className="border-b border-border pb-6">
            {event.category && <Badge variant="outline" className="mb-3">{event.category}</Badge>}
            <h1 className="text-3xl font-semibold leading-tight text-foreground">{event.title}</h1>
            {event.cause && <p className="mt-2 text-sm text-muted-foreground">{event.cause.name}</p>}
          </header>

          {event.description && (
            <section className="py-6" aria-labelledby="volunteer-description-title">
              <h2 id="volunteer-description-title" className="mb-3 text-lg font-semibold">{common('description')}</h2>
              <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{event.description}</p>
            </section>
          )}

          {event.impact_description && (
            <section className="border-t border-border py-6" aria-labelledby="volunteer-impact-title">
              <h2 id="volunteer-impact-title" className="mb-3 text-lg font-semibold">{common('about')}</h2>
              <p className="text-sm leading-7 text-muted-foreground">{event.impact_description}</p>
            </section>
          )}

          {event.skills_required.length > 0 && (
            <section className="border-t border-border py-6" aria-labelledby="volunteer-skills-title">
              <h2 id="volunteer-skills-title" className="mb-3 text-lg font-semibold">{t('required_skills')}</h2>
              <ul className="flex flex-wrap gap-2">
                {event.skills_required.map((skill) => <li key={skill}><Badge variant="secondary">{skill}</Badge></li>)}
              </ul>
            </section>
          )}
        </article>

        <aside>
          <Card className="rounded-md shadow-none lg:sticky lg:top-24">
            <CardHeader><CardTitle className="text-base">{t('title')}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {event.location && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4" aria-hidden="true" />{event.location}
                </p>
              )}
              {event.event_date && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  {formatters.date(locale, event.event_date)}
                </p>
              )}
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="h-4 w-4" aria-hidden="true" />
                {formatters.number(locale, slots)} {t('slots_left')}
              </p>
              {slots > 0 && <VolunteerRegisterButton eventId={event.id} eventDate={event.event_date} />}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}