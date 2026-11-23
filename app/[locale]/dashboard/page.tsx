import { Activity, CalendarDays, Heart, Users } from 'lucide-react'
import { redirect as nextRedirect } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { getDashboardData } from '@/lib/db/dashboard'
import { formatters } from '@/lib/formatters'
import { Link } from '@/lib/navigation'
import { getLocale, getTranslations } from 'next-intl/server'

export default async function DashboardPage() {
  const user = await getCurrentApplicationUser()
  const locale = await getLocale()
  if (!user) nextRedirect(`/${locale}/auth/sign-in`)

  const [dashboard, t] = await Promise.all([
    getDashboardData(user.id),
    getTranslations('dashboard'),
  ])
  const displayName = dashboard.displayName || user.email.split('@')[0]

  return (
    <div className="container mx-auto max-w-6xl px-4 py-10 sm:py-12">
      <header className="mb-8 flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">{t('welcome_back', { name: displayName })}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t('impact_desc')}</p>
        </div>
        <div className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{user.email}</span>
        </div>
      </header>

      <section aria-label={t('title')} className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-md shadow-none">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t('total_donated')}</CardTitle>
            <Heart className="h-4 w-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{formatters.currency(locale, dashboard.totalDonated / 100)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t('verified_contributions')}</p>
          </CardContent>
        </Card>

        <Card className="rounded-md shadow-none">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t('volunteer_activities')}</CardTitle>
            <CalendarDays className="h-4 w-4 text-secondary" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{formatters.number(locale, dashboard.volunteerCount)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t('registrations_hours')}</p>
          </CardContent>
        </Card>

        <Card className="rounded-md shadow-none">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t('communities_joined')}</CardTitle>
            <Users className="h-4 w-4 text-accent" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{formatters.number(locale, dashboard.communityCount)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t('active_spaces')}</p>
          </CardContent>
        </Card>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        <section aria-labelledby="dashboard-activity-title">
          <div className="mb-4">
            <h2 id="dashboard-activity-title" className="text-xl font-semibold">{t('recent_activity')}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t('latest_actions')}</p>
          </div>

          {dashboard.recentActivity.length === 0 ? (
            <div className="border-y border-dashed border-border py-10 text-center">
              <Activity className="mx-auto mb-3 h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">{t('no_activity')}</p>
              <Link className="mt-3 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline" href="/campaigns">
                {t('browse_campaigns')}
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {dashboard.recentActivity.map((item) => (
                <li key={`${item.type}-${item.id}`} className="flex items-center justify-between gap-4 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      {item.type === 'donation'
                        ? <Heart className="h-4 w-4" aria-hidden="true" />
                        : <Activity className="h-4 w-4" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {item.type === 'donation'
                          ? t('donated_to', {
                              amount: formatters.currency(locale, item.amount / 100, item.currency),
                              campaign: item.campaign_title || t('donate_campaign'),
                            })
                          : t('safety_checkin', { status: item.status })}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatters.date(locale, item.created_at)}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0 capitalize">{item.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-6">
          <section aria-labelledby="dashboard-actions-title">
            <h2 id="dashboard-actions-title" className="mb-3 text-xl font-semibold">{t('title')}</h2>
            <div className="grid gap-2">
              <Link className="rounded-md border border-border px-4 py-3 text-sm font-medium hover:bg-muted" href="/campaigns">
                {t('donate_campaign')}
              </Link>
              <Link className="rounded-md border border-border px-4 py-3 text-sm font-medium hover:bg-muted" href="/volunteer">
                {t('volunteer_locally')}
              </Link>
              <Link className="rounded-md border border-border px-4 py-3 text-sm font-medium hover:bg-muted" href="/community">
                {t('my_groups')}
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}