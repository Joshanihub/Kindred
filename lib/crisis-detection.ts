import { createDatabaseClient } from '@/lib/postgres'

const database = createDatabaseClient()

export interface CrisisSignal {
  source: 'NEWS_API' | 'TWITTER' | 'SATELLITE' | 'USER_REPORT' | 'COMBINATION'
  crisisType: 'CONFLICT' | 'NATURAL_DISASTER' | 'DISEASE' | 'FAMINE' | 'DISPLACEMENT'
  severity: 'CRITICAL' | 'MAJOR' | 'MODERATE' | 'MINOR'
  location: { lat: number; lon: number; name: string }
  affectedPopulation?: number
  confidence: number
  timestamp: Date
  rawData?: unknown
}

// Monitor multiple sources for crisis signals
export async function monitorCrisisSources(): Promise<CrisisSignal[]> {
  const signals: CrisisSignal[] = []

  try {
    // Monitor news APIs
    const newsSignals = await monitorNewsAPIs()
    signals.push(...newsSignals)

    // Monitor social media (Twitter, etc)
    const socialSignals = await monitorSocialMedia()
    signals.push(...socialSignals)

    // Monitor satellite data (conflicts, fires, floods)
    const satelliteSignals = await monitorSatelliteData()
    signals.push(...satelliteSignals)

    // Aggregate and deduplicate similar signals
    const aggregated = aggregateSignals(signals)

    // Auto-activate crisis response for high-confidence detections
    for (const signal of aggregated) {
      if (signal.confidence > 0.8 && signal.severity === 'CRITICAL') {
        await autoActivateCrisisResponse(signal)
      }
    }

    return aggregated
  } catch (error) {
    console.error('[Crisis Detection] Error:', error)
    return []
  }
}

async function monitorNewsAPIs(): Promise<CrisisSignal[]> {
  const signals: CrisisSignal[] = []

  try {
    // Use NewsAPI (requires API key)
    const apiKey = process.env.NEWS_API_KEY
    if (!apiKey) {
      console.warn('[Crisis Detection] NewsAPI key not configured')
      return signals
    }

    const keywords = ['conflict', 'war', 'earthquake', 'flood', 'hurricane', 'pandemic', 'disease outbreak', 'famine', 'refugee', 'displaced']

    for (const keyword of keywords) {
      const response = await fetch(`https://newsapi.org/v2/everything?q="${keyword}"&sortBy=publishedAt&language=en&apiKey=${apiKey}`)

      if (!response.ok) continue

      const data = await response.json()

      for (const article of data.articles || []) {
        const signal = parseNewsArticle(article)
        if (signal) signals.push(signal)
      }
    }
  } catch (error) {
    console.error('[Crisis Detection] NewsAPI error:', error)
  }

  return signals
}

function parseNewsArticle(article: unknown): CrisisSignal | null {
  if (!article || typeof article !== 'object') return null

  const articleData = article as Record<string, unknown>
  const title = typeof articleData.title === 'string' ? articleData.title : ''
  const description = typeof articleData.description === 'string' ? articleData.description : ''
  const publishedAt = typeof articleData.publishedAt === 'string' ? articleData.publishedAt : ''
  const url = typeof articleData.url === 'string' ? articleData.url : undefined
  if (!title && !description) return null

  const content = `${title} ${description}`.toLowerCase()

  // Detect crisis type
  let crisisType: CrisisSignal['crisisType'] | null = null
  let severity: CrisisSignal['severity'] = 'MODERATE'

  if (content.includes('conflict') || content.includes('war') || content.includes('fighting')) {
    crisisType = 'CONFLICT'
    severity = content.includes('killed') || content.includes('death') ? 'CRITICAL' : 'MAJOR'
  } else if (content.includes('earthquake') || content.includes('quake')) {
    crisisType = 'NATURAL_DISASTER'
    severity = 'CRITICAL'
  } else if (content.includes('flood') || content.includes('hurricane') || content.includes('tornado') || content.includes('storm')) {
    crisisType = 'NATURAL_DISASTER'
    severity = 'MAJOR'
  } else if (content.includes('disease') || content.includes('outbreak') || content.includes('epidemic') || content.includes('pandemic')) {
    crisisType = 'DISEASE'
    severity = 'MAJOR'
  } else if (content.includes('famine') || content.includes('starvation') || content.includes('hunger')) {
    crisisType = 'FAMINE'
    severity = 'MAJOR'
  } else if (content.includes('refugee') || content.includes('displaced') || content.includes('exodus')) {
    crisisType = 'DISPLACEMENT'
    severity = 'MAJOR'
  }

  if (!crisisType) return null

  return {
    source: 'NEWS_API',
    crisisType,
    severity,
    location: { lat: 0, lon: 0, name: extractLocation(content) },
    confidence: 0.7,
    timestamp: publishedAt && !Number.isNaN(Date.parse(publishedAt)) ? new Date(publishedAt) : new Date(),
    rawData: { title, url },
  }
}

async function monitorSocialMedia(): Promise<CrisisSignal[]> {
  const signals: CrisisSignal[] = []

  try {
    // Monitor Twitter/X using real-time API
    // Requires: Twitter API v2 access
    // Set env: TWITTER_BEARER_TOKEN

    const bearerToken = process.env.TWITTER_BEARER_TOKEN
    if (!bearerToken) {
      console.warn('[Crisis Detection] Twitter API not configured')
      return signals
    }

    const searchQueries = [
      'urgent help needed',
      'crisis alert',
      'emergency situation',
      'earthquake',
      'flood',
      'attack',
      'displaced families',
    ]

    for (const query of searchQueries) {
      const response = await fetch(`https://api.twitter.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=10`, {
        headers: { Authorization: `Bearer ${bearerToken}` },
      })

      if (!response.ok) continue

      const data = await response.json()

      for (const tweet of data.data || []) {
        const signal = parseTwitterTweet(tweet.text)
        if (signal) signals.push(signal)
      }
    }
  } catch (error) {
    console.error('[Crisis Detection] Twitter error:', error)
  }

  return signals
}

function parseTwitterTweet(text: string): CrisisSignal | null {
  const content = text.toLowerCase()

  let crisisType: CrisisSignal['crisisType'] | null = null
  let severity: CrisisSignal['severity'] = 'MODERATE'

  if (content.includes('attack') || content.includes('bombing') || content.includes('gunfire')) {
    crisisType = 'CONFLICT'
    severity = 'CRITICAL'
  } else if (content.includes('earthquake') || content.includes('tremor')) {
    crisisType = 'NATURAL_DISASTER'
    severity = 'CRITICAL'
  }

  if (!crisisType) return null

  return {
    source: 'TWITTER',
    crisisType,
    severity,
    location: { lat: 0, lon: 0, name: extractLocation(content) },
    confidence: 0.6, // Lower confidence than news
    timestamp: new Date(),
  }
}

async function monitorSatelliteData(): Promise<CrisisSignal[]> {
  // Monitoring satellite imagery for:
  // - Active fires/explosions
  // - Flooding
  // - Smoke plumes from conflicts
  // - Large displaced population movements

  // Requires: Integration with NOAA, NASA, or commercial satellite providers
  // For now, return empty as this is complex

  console.log('[Crisis Detection] Satellite monitoring would check NOAA, NASA data')
  return []
}

function aggregateSignals(signals: CrisisSignal[]): CrisisSignal[] {
  // Group signals by location and type
  const grouped: Record<string, CrisisSignal[]> = {}

  for (const signal of signals) {
    const key = `${signal.crisisType}_${signal.location.name}`
    if (!grouped[key]) grouped[key] = []
    grouped[key].push(signal)
  }

  // Average confidence across multiple sources
  const aggregated: CrisisSignal[] = []

  for (const group of Object.values(grouped)) {
    if (group.length > 0) {
      const avgConfidence = group.reduce((sum, s) => sum + s.confidence, 0) / group.length
      const maxSeverity = group.reduce((max, s) => (s.severity === 'CRITICAL' ? 'CRITICAL' : max), group[0].severity)

      aggregated.push({
        ...group[0],
        severity: maxSeverity,
        confidence: Math.min(avgConfidence + 0.1 * (group.length - 1), 1), // Boost confidence with multiple sources
        source: group.length > 1 ? 'COMBINATION' : group[0].source,
      })
    }
  }

  return aggregated
}

async function autoActivateCrisisResponse(signal: CrisisSignal): Promise<void> {
  try {
    console.log('[Crisis Detection] Auto-activating crisis response:', signal.crisisType)

    // 1. Create crisis alert if doesn't exist
    const { data: existingAlert } = await database
      .from('crisis_alerts')
      .select('id')
      .eq('location_name', signal.location.name)
      .eq('status', 'ACTIVE')
      .single()

    let crisisAlertId = existingAlert?.id

    if (!crisisAlertId) {
      const { data: newAlert, error } = await database
        .from('crisis_alerts')
        .insert({
          title: `${signal.severity} - ${signal.crisisType} in ${signal.location.name}`,
          description: `Detected via ${signal.source}`,
          severity_level: signal.severity,
          crisis_type: signal.crisisType,
          location_lat: signal.location.lat,
          location_lon: signal.location.lon,
          location_name: signal.location.name,
          status: 'ACTIVE',
          auto_detected: true,
        })
        .select()
        .single()

      if (error) throw error
      crisisAlertId = newAlert?.id
    }

    // 2. Log crisis detection
    await database.from('crisis_detections').insert({
      crisis_alert_id: crisisAlertId,
      detection_source: signal.source,
      detected_at: signal.timestamp,
      confidence_score: signal.confidence,
      location_lat: signal.location.lat,
      location_lon: signal.location.lon,
      location_name: signal.location.name,
      severity_level: signal.severity,
      crisis_type: signal.crisisType,
      affected_population_estimate: signal.affectedPopulation,
      data_sources: { source: signal.source },
      auto_activation_triggered: true,
    })

    // 3. Send notifications to relevant users
    await sendCrisisNotifications(signal)

    // 4. Activate mentor availability
    await activateMentorNetwork(signal)

    // 5. Pre-position resources
    await prePositionResources(signal)
  } catch (error) {
    console.error('[Crisis Detection] Error auto-activating:', error)
  }
}

async function sendCrisisNotifications(signal: CrisisSignal): Promise<void> {
  // Get users in affected region
  const { data: users, error } = await database
    .from('users')
    .select('id, notification_preferences')
    .contains('interested_regions', [signal.location.name])

  if (error || !users) return

  // Send SMS, push, email notifications
  for (const user of users) {
    // This would integrate with SMS/push notification services
    console.log(`[Crisis Detection] Notifying user: ${user.id}`)
  }
}

async function activateMentorNetwork(signal: CrisisSignal): Promise<void> {
  // Alert mentors in affected region
  const { data: mentors, error } = await database
    .from('mentors')
    .select('id')
    .contains('service_regions', [signal.location.name])

  if (error || !mentors) return

  // Offer crisis mode activation incentives
  console.log(`[Crisis Detection] Activated ${mentors.length} mentors`)
}

async function prePositionResources(signal: CrisisSignal): Promise<void> {
  // Based on crisis type, move supplies closer to affected area
  console.log(`[Crisis Detection] Pre-positioning resources for ${signal.crisisType}`)

  // This would trigger logistics partners to move supplies
  // Implementation depends on partner API integrations
}

function extractLocation(text: string): string {
  // Simple location extraction - in production would use NLP
  const countries = ['Syria', 'Turkey', 'Lebanon', 'Palestine', 'Yemen', 'Afghanistan', 'Ukraine', 'Sudan', 'Myanmar']

  for (const country of countries) {
    if (text.includes(country.toLowerCase())) {
      return country
    }
  }

  return 'Unknown Location'
}
