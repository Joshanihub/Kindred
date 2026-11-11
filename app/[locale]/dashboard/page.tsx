'use client'

import { useState, useEffect } from 'react'
import { useRouter, Link } from '@/lib/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Heart, BarChart3, Users, LogOut, Loader2, Calendar } from 'lucide-react'
import { getCurrentUser, signOut } from '@/lib/auth'
import { User } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'
import { useTranslations } from 'next-intl'
import { TranslatedText } from '@/components/translated-text'
import { z } from 'zod'


const supabase = createClient()

type DashboardDonationActivity = {
  id: string
  type: 'donation'
  amount: number
  status: string
  created_at: string
  campaign?: { title: string } | null
}

type DashboardCheckinActivity = {
  id: string
  type: 'checkin'
  status: string
  created_at: string
}

type DashboardActivity = DashboardDonationActivity | DashboardCheckinActivity

export default function DashboardPage() {
  const t = useTranslations('dashboard')
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    totalDonated: 0,
    volunteerCount: 0,
    communityCount: 0,
  })
  const [recentActivity, setRecentActivity] = useState<DashboardActivity[]>([])

  useEffect(() => {
    async function loadData() {
      try {
        const currentUser = await getCurrentUser()
        if (!currentUser) {
          router.push('/auth/sign-in')
          return
        }
        setUser(currentUser)

        // Load stats
        const { data: donations } = await supabase
          .from('donations')
          .select('amount')
          .eq('user_id', currentUser.id)
          .eq('status', 'succeeded')

        const totalDonated = donations?.reduce((sum, d) => sum + d.amount, 0) || 0

        const volunteerResponse = await fetch(
          `/api/volunteer?userId=${encodeURIComponent(currentUser.id)}`,
          { cache: 'no-store', credentials: 'same-origin' },
        )
        if (!volunteerResponse.ok) {
          throw new Error('Failed to load volunteer registrations.')
        }
        const volunteerRegistrations = z.array(
          z.object({ id: z.string().uuid() }),
        ).parse(await volunteerResponse.json())

        const { count: communityCount } = await supabase
          .from('community_memberships')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', currentUser.id)

        setStats({
          totalDonated: totalDonated / 100, // Cents to dollars
          volunteerCount: volunteerRegistrations.length,
          communityCount: communityCount || 0,
        })

        // Load recent activity (mix of donations and checkins for demo)
        const { data: recentDonations } = await supabase
          .from('donations')
          .select('*, campaign:campaigns(title)')
          .eq('user_id', currentUser.id)
          .order('created_at', { ascending: false })
          .limit(3)

        const { data: recentCheckins } = await supabase
          .from('safety_checkins')
          .select('*')
          .eq('user_id', currentUser.id)
          .order('created_at', { ascending: false })
          .limit(3)

        const activity: DashboardActivity[] = [
          ...(recentDonations || []).map(d => ({ ...d, type: 'donation' as const })),
          ...(recentCheckins || []).map(c => ({ ...c, type: 'checkin' as const })),
        ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

        setRecentActivity(activity.slice(0, 5))

      } catch (error) {
        console.error('Failed to load dashboard data:', error)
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
        <div className="flex-1 container mx-auto px-4 py-12 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">{t('loading')}</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              {t('welcome_back', { name: user.display_name || user.email?.split('@')[0] })}
            </h1>
            <p className="text-muted-foreground mt-1">{t('impact_desc')}</p>
          </div>
          <div className="flex items-center gap-2">
            {user.role === 'admin' && (
              <Button variant="outline" asChild>
                <Link href="/admin">{t('admin_panel')}</Link>
              </Button>
            )}
            <Button variant="ghost" onClick={handleSignOut} className="text-destructive hover:text-destructive hover:bg-destructive/10">
              <LogOut className="w-4 h-4 mr-2" />
              {t('sign_out')}
            </Button>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                {t('total_donated')}
                <Heart className="w-4 h-4 text-primary" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-foreground"><TranslatedText messageKey="ui_text.text_3cdf2936da2f" />{stats.totalDonated.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground mt-1">{t('verified_contributions')}</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                {t('volunteer_activities')}
                <Calendar className="w-4 h-4 text-secondary" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-foreground">{stats.volunteerCount}</div>
              <p className="text-xs text-muted-foreground mt-1">{t('registrations_hours')}</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                {t('communities_joined')}
                <Users className="h-4 w-4 text-accent" />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-foreground">{stats.communityCount}</div>
              <p className="text-xs text-muted-foreground mt-1">{t('active_spaces')}</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle>{t('recent_activity')}</CardTitle>
                <CardDescription>{t('latest_actions')}</CardDescription>
              </CardHeader>
              <CardContent>
                {recentActivity.length === 0 ? (
                  <div className="text-center py-12 border-2 border-dashed rounded-lg">
                    <p className="text-muted-foreground">{t('no_activity')}</p>
                    <Button variant="link" asChild>
                      <Link href="/campaigns">{t('browse_campaigns')}</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {recentActivity.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-full ${item.type === 'donation' ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary'}`}>
                            {item.type === 'donation' ? <Heart className="w-4 h-4" /> : <BarChart3 className="w-4 h-4" />}
                          </div>
                          <div>
                            <p className="text-sm font-medium">
                              {item.type === 'donation' 
                                ? t('donated_to', { amount: '$' + (item.amount / 100).toLocaleString(), campaign: item.campaign?.title ?? t('donate_campaign') })
                                : t('safety_checkin', { status: item.status })
                              }
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(item.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="capitalize">
                          {item.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Button className="h-24 flex-col gap-2 bg-primary/5 border-primary/20 text-foreground hover:bg-primary/10" variant="outline" asChild>
                <Link href="/campaigns">
                  <Heart className="w-6 h-6 text-primary" />
                  <span>{t('donate_campaign')}</span>
                </Link>
              </Button>
              <Button className="h-24 flex-col gap-2 bg-secondary/5 border-secondary/20 text-foreground hover:bg-secondary/10" variant="outline" asChild>
                <Link href="/volunteer">
                  <Calendar className="w-6 h-6 text-secondary" />
                  <span>{t('volunteer_locally')}</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Profile Info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t('your_profile')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground uppercase font-semibold">{t('account_email')}</span>
                  <span className="text-sm font-medium">{user.email}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground uppercase font-semibold">{t('user_role')}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">{user.role}</Badge>
                    {user.role === 'admin' && <Badge variant="default" className="bg-red-500">{t('system_admin')}</Badge>}
                  </div>
                </div>
                <Button variant="outline" className="w-full mt-2" size="sm">
                  {t('update_settings')}
                </Button>
              </CardContent>
            </Card>

            {/* Support */}
            <Card className="bg-accent/5 border-accent/20">
              <CardHeader>
                <CardTitle className="text-lg">{t('need_support')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">{t('support_desc')}</p>
                <Button variant="outline" className="w-full justify-start text-xs h-9">
                  {t('knowledge_base')}
                </Button>
                <Button variant="outline" className="w-full justify-start text-xs h-9">
                  {t('open_ticket')}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
