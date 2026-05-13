import { createClient } from '@supabase/supabase-js'
import { Database } from '@/lib/types'

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export interface AnalyticsMetric {
  name: string
  value: number
  category: string
  timestamp: Date
  regionId?: string
}

// Record metric
export async function recordMetric(metric: AnalyticsMetric): Promise<void> {
  try {
    const { error } = await supabase.from('analytics_metrics').insert({
      metric_name: metric.name,
      metric_value: metric.value,
      metric_category: metric.category,
      region_id: metric.regionId,
      recorded_at: metric.timestamp,
      time_period: 'DAILY',
    })

    if (error) throw error
  } catch (error) {
    console.error('[Analytics] Recording error:', error)
  }
}

// Get dashboard data
export async function getDashboardData(regionId?: string): Promise<any> {
  try {
    // Get key metrics
    const metrics = await getKeyMetrics(regionId)
    const trends = await getTrendData(regionId)
    const hotspots = await getCrisisHotspots(regionId)
    const aiMatching = await getAIMatchingStats(regionId)
    const mentorActivity = await getMentorActivity(regionId)

    return {
      metrics,
      trends,
      hotspots,
      aiMatching,
      mentorActivity,
      timestamp: new Date(),
    }
  } catch (error) {
    console.error('[Analytics] Dashboard error:', error)
    return null
  }
}

// Key performance indicators
async function getKeyMetrics(regionId?: string): Promise<any> {
  try {
    let qb = supabase.from('analytics_metrics').select('*').order('recorded_at', { ascending: false }).limit(100)

    if (regionId) {
      qb = qb.eq('region_id', regionId)
    }

    const { data, error } = await qb

    if (error) throw error

    // Group by metric name and get latest value
    const metrics: Record<string, any> = {}

    for (const m of data || []) {
      if (!metrics[m.metric_name] || new Date(m.recorded_at) > new Date(metrics[m.metric_name].recorded_at)) {
        metrics[m.metric_name] = m
      }
    }

    return {
      activeUsers: metrics['ACTIVE_USERS']?.metric_value || 0,
      activeMentors: metrics['ACTIVE_MENTORS']?.metric_value || 0,
      crisissAlertsToday: metrics['CRISIS_ALERTS_TODAY']?.metric_value || 0,
      matchesCompleted: metrics['MATCHES_COMPLETED']?.metric_value || 0,
      donationsTotal: metrics['DONATIONS_TOTAL']?.metric_value || 0,
    }
  } catch (error) {
    console.error('[Analytics] Metrics error:', error)
    return {}
  }
}

// Get trend data over time
async function getTrendData(regionId?: string): Promise<any> {
  try {
    // Get last 7 days of data
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    let qb = supabase
      .from('analytics_metrics')
      .select('*')
      .gte('recorded_at', sevenDaysAgo.toISOString())
      .order('recorded_at', { ascending: true })

    if (regionId) {
      qb = qb.eq('region_id', regionId)
    }

    const { data, error } = await qb

    if (error) throw error

    // Group by date
    const trends: Record<string, any> = {}

    for (const m of data || []) {
      const date = new Date(m.recorded_at).toISOString().split('T')[0]
      if (!trends[date]) trends[date] = {}

      if (!trends[date][m.metric_name]) {
        trends[date][m.metric_name] = []
      }
      trends[date][m.metric_name].push(m.metric_value)
    }

    // Average daily values
    return Object.entries(trends).map(([date, metrics]) => ({
      date,
      ...Object.fromEntries(
        Object.entries(metrics as Record<string, number[]>).map(([name, values]) => [
          name,
          values.reduce((a, b) => a + b, 0) / values.length,
        ])
      ),
    }))
  } catch (error) {
    console.error('[Analytics] Trends error:', error)
    return []
  }
}

// Get crisis hotspots
async function getCrisisHotspots(regionId?: string): Promise<any> {
  try {
    let qb = supabase.from('crisis_alerts').select('location_name, severity_level').eq('status', 'ACTIVE')

    if (regionId) {
      qb = qb.eq('region_id', regionId)
    }

    const { data, error } = await qb

    if (error) throw error

    // Group by location
    const hotspots: Record<string, any> = {}

    for (const alert of data || []) {
      if (!hotspots[alert.location_name]) {
        hotspots[alert.location_name] = { count: 0, severity: 'LOW' }
      }
      hotspots[alert.location_name].count++

      // Update to highest severity
      const severityOrder = { CRITICAL: 4, MAJOR: 3, MODERATE: 2, LOW: 1 }
      if (severityOrder[alert.severity_level as keyof typeof severityOrder] > severityOrder[hotspots[alert.location_name].severity as keyof typeof severityOrder]) {
        hotspots[alert.location_name].severity = alert.severity_level
      }
    }

    return Object.entries(hotspots)
      .map(([location, data]) => ({ location, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
  } catch (error) {
    console.error('[Analytics] Hotspots error:', error)
    return []
  }
}

// Get AI matching statistics
async function getAIMatchingStats(regionId?: string): Promise<any> {
  try {
    let qb = supabase.from('ai_matches').select('status, confidence_score')

    const { data, error } = await qb

    if (error) throw error

    const stats = {
      total: data?.length || 0,
      accepted: data?.filter((m) => m.status === 'ACCEPTED').length || 0,
      completed: data?.filter((m) => m.status === 'COMPLETED').length || 0,
      avgConfidence: data && data.length > 0 ? data.reduce((sum, m) => sum + m.confidence_score, 0) / data.length : 0,
    }

    return stats
  } catch (error) {
    console.error('[Analytics] AI Matching error:', error)
    return {}
  }
}

// Get mentor activity
async function getMentorActivity(regionId?: string): Promise<any> {
  try {
    const { data: mentors, error } = await supabase.from('mentors').select('id, rating, active_sessions_count').eq('status', 'ACTIVE')

    if (error) throw error

    return {
      totalActive: mentors?.length || 0,
      averageRating: mentors && mentors.length > 0 ? mentors.reduce((sum, m) => sum + (m.rating || 0), 0) / mentors.length : 0,
      totalActiveSessions: mentors?.reduce((sum, m) => sum + (m.active_sessions_count || 0), 0) || 0,
      avgSessionsPerMentor: mentors && mentors.length > 0 ? mentors.reduce((sum, m) => sum + (m.active_sessions_count || 0), 0) / mentors.length : 0,
    }
  } catch (error) {
    console.error('[Analytics] Mentor activity error:', error)
    return {}
  }
}

// Get admin dashboard configuration
export async function getAdminDashboard(adminId: string, dashboardType: string = 'CRISIS_CENTER'): Promise<any> {
  try {
    const { data, error } = await supabase
      .from('admin_dashboards')
      .select('*')
      .eq('admin_user_id', adminId)
      .eq('dashboard_type', dashboardType)
      .single()

    if (error) {
      // Create default dashboard
      const defaultConfig = getDefaultDashboardConfig(dashboardType)
      return defaultConfig
    }

    return {
      ...data,
      configuration: data.configuration || {},
      widgets: data.widgets || [],
    }
  } catch (error) {
    console.error('[Analytics] Dashboard config error:', error)
    return null
  }
}

function getDefaultDashboardConfig(type: string): any {
  const configs: Record<string, any> = {
    CRISIS_CENTER: {
      widgets: [
        { id: 'active_crises', title: 'Active Crises', type: 'map' },
        { id: 'mentor_availability', title: 'Mentor Availability', type: 'gauge' },
        { id: 'response_times', title: 'Avg Response Time', type: 'metric' },
        { id: 'hotspots', title: 'Crisis Hotspots', type: 'list' },
      ],
    },
    IMPACT: {
      widgets: [
        { id: 'lives_helped', title: 'Lives Helped', type: 'metric' },
        { id: 'donations_impact', title: 'Donation Impact', type: 'chart' },
        { id: 'satisfaction_rate', title: 'Satisfaction Rate', type: 'gauge' },
      ],
    },
    QUALITY: {
      widgets: [
        { id: 'mentor_ratings', title: 'Mentor Ratings', type: 'chart' },
        { id: 'user_feedback', title: 'User Feedback', type: 'list' },
        { id: 'system_uptime', title: 'System Uptime', type: 'metric' },
      ],
    },
  }

  return configs[type] || configs.CRISIS_CENTER
}
