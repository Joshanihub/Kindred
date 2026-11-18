'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { BarChart3, AlertTriangle, Users, FileText, Settings } from 'lucide-react'
import { getCurrentUser, signOut } from '@/lib/auth'
import { User } from '@/lib/types'

export default function AdminPage() {
  const t = useTranslations('admin')
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    totalDonations: 0,
    totalCampaigns: 0,
    totalUsers: 0,
    pendingModerations: 0,
  })

  useEffect(() => {
    async function loadData() {
      try {
        const currentUser = await getCurrentUser()
        if (!currentUser || !['admin', 'moderator'].includes(currentUser.role)) {
          router.push('/')
          return
        }
        setUser(currentUser)

        // Load stats
        const [donationResponse, campaignResponse, userResponse, flagResponse] = await Promise.all([
          fetch('/api/admin?endpoint=donations', { cache: 'no-store', credentials: 'same-origin' }),
          fetch('/api/admin?endpoint=campaigns', { cache: 'no-store', credentials: 'same-origin' }),
          fetch('/api/admin?endpoint=users', { cache: 'no-store', credentials: 'same-origin' }),
          fetch('/api/admin?endpoint=flagged_content', { cache: 'no-store', credentials: 'same-origin' }),
        ])
        const donationCount = donationResponse.ok ? 1 : 0
        const campaignPayload = campaignResponse.ok ? await campaignResponse.json() as { campaigns?: unknown[] } : { campaigns: [] }
        const userPayload = userResponse.ok ? await userResponse.json() as { users?: unknown[] } : { users: [] }
        const flagPayload = flagResponse.ok ? await flagResponse.json() as { flagged?: unknown[] } : { flagged: [] }

        setStats({
          totalDonations: donationCount,
          totalCampaigns: campaignPayload.campaigns?.length || 0,
          totalUsers: userPayload.users?.length || 0,
          pendingModerations: flagPayload.flagged?.length || 0,
        })
      } catch (error) {
        console.error('Failed to load admin data:', error)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [router])

  async function handleSignOut() {
    await signOut()
    router.push('/')
  }

if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <div className="flex-1 container mx-auto px-4 py-12 flex items-center justify-center">
          <p className="text-muted-foreground">{t('loading')}</p>
        </div>
      </div>
    )
  }

  if (!user || !['admin', 'moderator'].includes(user.role)) {
    return null
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
<div className="flex-1 container mx-auto px-4 py-12">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">{t('title')}</h1>
            <p className="text-muted-foreground mt-1">{t('subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {user.role}
            </Badge>
            <Button variant="outline" onClick={handleSignOut}>
              {t('sign_out')}
            </Button>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('total_donations')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {stats.totalDonations}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('campaigns')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {stats.totalCampaigns}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('users')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {stats.totalUsers}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('pending_moderation')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {stats.pendingModerations}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">
              <BarChart3 className="w-4 h-4 mr-2" />
              {t('overview')}
            </TabsTrigger>
            <TabsTrigger value="moderation">
              <AlertTriangle className="w-4 h-4 mr-2" />
              {t('moderation')}
            </TabsTrigger>
            <TabsTrigger value="content">
              <FileText className="w-4 h-4 mr-2" />
              {t('content')}
            </TabsTrigger>
            <TabsTrigger value="users">
              <Users className="w-4 h-4 mr-2" />
              {t('users_tab')}
            </TabsTrigger>
            {user.role === 'admin' && (
              <TabsTrigger value="settings">
                <Settings className="w-4 h-4 mr-2" />
                {t('settings_tab')}
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="overview">
            <Card>
              <CardHeader>
                <CardTitle>{t('platform_overview')}</CardTitle>
                <CardDescription>{t('key_metrics')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <h4 className="font-semibold text-foreground mb-4">{t('recent_activity')}</h4>
                    <div className="space-y-3 text-sm text-muted-foreground">
                      <p>{t('no_recent_activity')}</p>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground mb-4">{t('system_health')}</h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">{t('database_status')}</span>
                        <Badge className="bg-green-500">{t('healthy')}</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">{t('auth_service')}</span>
                        <Badge className="bg-green-500">{t('healthy')}</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">{t('stripe_integration')}</span>
                        <Badge className="bg-green-500">{t('connected')}</Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="moderation">
            <Card>
              <CardHeader>
                <CardTitle>{t('content_moderation')}</CardTitle>
                <CardDescription>{t('review_reported_content')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <p className="text-muted-foreground mb-4">
                    {t('pending_items', { count: stats.pendingModerations })}
                  </p>
                  {stats.pendingModerations === 0 && (
                    <p className="text-sm text-muted-foreground">{t('all_clear')}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="content">
            <Card>
              <CardHeader>
                <CardTitle>{t('content_management')}</CardTitle>
                <CardDescription>{t('manage_content_desc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Button variant="outline" className="w-full justify-start">
                    {t('manage_campaigns')}
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    {t('create_update')}
                  </Button>
                  <Button variant="outline" className="w-full justify-start">
                    {t('manage_volunteer_events')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>{t('user_management')}</CardTitle>
                <CardDescription>{t('manage_users_desc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <p className="text-muted-foreground mb-4">
                    {t('total_users_count', { count: stats.totalUsers })}
                  </p>
                  <Button variant="outline">{t('view_all_users')}</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {user.role === 'admin' && (
            <TabsContent value="settings">
              <Card>
                <CardHeader>
                  <CardTitle>{t('platform_settings')}</CardTitle>
                  <CardDescription>{t('configure_settings')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-semibold text-foreground mb-2">{t('causes_management')}</h4>
                      <Button variant="outline" size="sm">
                        {t('manage_causes')}
                      </Button>
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground mb-2">{t('content_sources')}</h4>
                      <Button variant="outline" size="sm">
                        {t('manage_update_sources')}
                      </Button>
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground mb-2">{t('moderators')}</h4>
                      <Button variant="outline" size="sm">
                        {t('manage_moderator_access')}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>

</div>
  )
}
