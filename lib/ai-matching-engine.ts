import { createClient } from '@supabase/supabase-js'
import { Database } from '@/lib/types'

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export interface MatchRequest {
  requestType: 'SUPPLY' | 'MENTOR' | 'SHELTER' | 'MEDICAL'
  userId: string
  requirements: Record<string, any>
  urgency: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
  location?: { lat: number; lon: number }
  preferences?: {
    language?: string
    gender?: string
    expertise?: string[]
    availability?: 'IMMEDIATE' | 'WITHIN_24H' | 'FLEXIBLE'
  }
}

export interface MatchResult {
  matchId: string
  matchedEntityId: string
  matchType: string
  score: number
  reasons: string[]
  estimatedWaitTime?: number
}

// Intelligent matching using ML-like algorithms
export async function findMatches(request: MatchRequest): Promise<MatchResult[]> {
  try {
    let matches: any[] = []

    switch (request.requestType) {
      case 'MENTOR':
        matches = await findMentorMatches(request)
        break
      case 'SUPPLY':
        matches = await findSupplyMatches(request)
        break
      case 'SHELTER':
        matches = await findShelterMatches(request)
        break
      case 'MEDICAL':
        matches = await findMedicalMatches(request)
        break
    }

    // Score and rank matches
    const scoredMatches = matches.map((match) => scoreMatch(match, request)).sort((a, b) => b.score - a.score)

    // Create AI match records
    for (const match of scoredMatches.slice(0, 3)) {
      await supabase.from('ai_matches').insert({
        request_id: null,
        request_type: request.requestType,
        user_id: request.userId,
        matched_with: match.matchedEntityId,
        match_type: request.requestType,
        confidence_score: match.score,
        matching_criteria: { reasons: match.reasons, urgency: request.urgency },
        ai_model_version: '1.0',
        status: 'PROPOSED',
      })
    }

    return scoredMatches.slice(0, 5)
  } catch (error) {
    console.error('[AI Matching] Error:', error)
    throw error
  }
}

async function findMentorMatches(request: MatchRequest): Promise<any[]> {
  const { data: mentors, error } = await supabase
    .from('mentors')
    .select(
      `
      id,
      full_name,
      expertise,
      languages,
      availability,
      rating,
      active_sessions_count,
      response_time_minutes
    `
    )
    .eq('status', 'ACTIVE')
    .lte('active_sessions_count', 10) // Not overloaded

  if (error) throw error

  return (
    mentors?.map((mentor: any) => ({
      matchedEntityId: mentor.id,
      name: mentor.full_name,
      type: 'MENTOR',
      score: 0,
      mentor,
    })) || []
  )
}

async function findSupplyMatches(request: MatchRequest): Promise<any[]> {
  const { data: suppliers, error } = await supabase
    .from('supply_providers')
    .select('*')
    .eq('status', 'ACTIVE')

  if (error) throw error

  return (
    suppliers?.map((supplier: any) => ({
      matchedEntityId: supplier.id,
      name: supplier.name,
      type: 'SUPPLIER',
      score: 0,
      supplier,
    })) || []
  )
}

async function findShelterMatches(request: MatchRequest): Promise<any[]> {
  const { data: shelters, error } = await supabase
    .from('aid_centers')
    .select('*')
    .eq('type', 'SHELTER')
    .eq('status', 'ACTIVE')

  if (error) throw error

  return (
    shelters?.map((shelter: any) => ({
      matchedEntityId: shelter.id,
      name: shelter.name,
      type: 'SHELTER',
      score: 0,
      shelter,
    })) || []
  )
}

async function findMedicalMatches(request: MatchRequest): Promise<any[]> {
  const { data: medicalProviders, error } = await supabase
    .from('aid_centers')
    .select('*')
    .eq('type', 'MEDICAL')
    .eq('status', 'ACTIVE')

  if (error) throw error

  return (
    medicalProviders?.map((provider: any) => ({
      matchedEntityId: provider.id,
      name: provider.name,
      type: 'MEDICAL',
      score: 0,
      provider,
    })) || []
  )
}

function scoreMatch(match: any, request: MatchRequest): MatchResult {
  let score = 0
  const reasons: string[] = []

  // Language match
  if (request.preferences?.language && match.mentor?.languages?.includes(request.preferences.language)) {
    score += 30
    reasons.push('Speaks your language')
  }

  // Expertise match
  if (
    request.preferences?.expertise &&
    match.mentor?.expertise?.some((exp: string) => request.preferences?.expertise?.includes(exp))
  ) {
    score += 25
    reasons.push('Has relevant expertise')
  }

  // Availability match
  if (request.preferences?.availability === 'IMMEDIATE' && match.mentor?.response_time_minutes < 5) {
    score += 20
    reasons.push('Can respond immediately')
  }

  // Rating
  if (match.mentor?.rating) {
    score += match.mentor.rating * 5
    reasons.push(`Highly rated (${match.mentor.rating}/5)`)
  }

  // Workload
  if (match.mentor?.active_sessions_count < 5) {
    score += 15
    reasons.push('Has availability')
  }

  // Urgency consideration
  if (request.urgency === 'CRITICAL' && match.mentor?.response_time_minutes < 15) {
    score += 10
    reasons.push('Responds to emergencies')
  }

  return {
    matchId: `match_${Date.now()}`,
    matchedEntityId: match.matchedEntityId,
    matchType: match.type,
    score: Math.min(score, 100), // Cap at 100
    reasons,
    estimatedWaitTime: match.mentor?.response_time_minutes || 30,
  }
}

// Predictive matching - what will be needed next
export async function predictNextNeeds(userId: string, crisisType: string): Promise<string[]> {
  // Based on crisis type and user profile, predict what they'll need
  const predictions: Record<string, string[]> = {
    CONFLICT: ['shelter', 'medical', 'trauma support', 'legal aid', 'communication'],
    NATURAL_DISASTER: ['shelter', 'food', 'water', 'medical', 'search and rescue'],
    DISEASE: ['medical', 'mental health', 'supply chain', 'information'],
    FAMINE: ['food', 'water', 'nutrition', 'livelihood recovery'],
  }

  return predictions[crisisType] || []
}

// Supply demand matching - prevent waste
export async function matchSupplyDemand(): Promise<any[]> {
  try {
    // Get open supply requests
    const { data: requests, error: reqError } = await supabase
      .from('supply_matching')
      .select('*')
      .eq('status', 'OPEN')

    if (reqError) throw reqError

    // Get available supplies
    const { data: supplies, error: supError } = await supabase
      .from('supply_providers')
      .select('*')
      .eq('status', 'ACTIVE')

    if (supError) throw supError

    const matches: any[] = []

    // Match using simple algorithm
    for (const request of requests || []) {
      for (const supply of supplies || []) {
        const match = calculateSupplyMatchScore(request, supply)
        if (match.score > 0.6) {
          matches.push({
            requestId: request.id,
            supplierId: supply.id,
            score: match.score,
            quantity: Math.min(request.quantity_needed, supply.quantity_available),
            estimatedDelivery: match.deliveryTime,
          })
        }
      }
    }

    // Sort by score and update highest matches
    matches.sort((a, b) => b.score - a.score)

    return matches.slice(0, 10)
  } catch (error) {
    console.error('[AI Matching] Supply/Demand error:', error)
    return []
  }
}

function calculateSupplyMatchScore(request: any, supply: any): { score: number; deliveryTime: number } {
  let score = 0
  let deliveryTime = 24

  // Same supply type
  if (request.supply_type === supply.supply_type) {
    score += 0.4
  }

  // Distance
  if (request.location && supply.location) {
    const distance = calculateDistance(request.location, supply.location)
    if (distance < 10) {
      score += 0.3
      deliveryTime = 2
    } else if (distance < 50) {
      score += 0.2
      deliveryTime = 6
    }
  }

  // Quantity match
  if (supply.quantity_available >= request.quantity_needed) {
    score += 0.2
  }

  // Quality/certification
  if (supply.certified || supply.verified) {
    score += 0.1
  }

  return { score: Math.min(score, 1), deliveryTime }
}

function calculateDistance(loc1: any, loc2: any): number {
  // Haversine formula
  const R = 6371 // Earth's radius in km
  const dLat = ((loc2.lat - loc1.lat) * Math.PI) / 180
  const dLon = ((loc2.lon - loc1.lon) * Math.PI) / 180
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos((loc1.lat * Math.PI) / 180) * Math.cos((loc2.lat * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}
