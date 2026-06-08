import { getAuthenticatedServerClient } from '@/lib/supabase'
import { NextRequest } from 'next/server'

export interface FeatureFlag {
  id: string
  name: string
  is_enabled: boolean
  rollout_percentage: number
}

// In-memory cache to avoid hitting Supabase for every flag check
let flagsCache: Record<string, FeatureFlag> = {}
let lastCacheUpdate = 0
const CACHE_TTL_MS = 60000 // 1 minute

export async function getFeatureFlags(request: NextRequest): Promise<Record<string, FeatureFlag>> {
  if (Date.now() - lastCacheUpdate < CACHE_TTL_MS && Object.keys(flagsCache).length > 0) {
    return flagsCache
  }

  const { client: supabase } = await getAuthenticatedServerClient(request)
  const { data: flags, error } = await supabase.from('feature_flags').select('*')
  
  if (error || !flags) {
    console.error('Failed to load feature flags:', error)
    return flagsCache // Return old cache if database is down
  }

  const newCache: Record<string, FeatureFlag> = {}
  flags.forEach(flag => {
    newCache[flag.name] = flag
  })

  flagsCache = newCache
  lastCacheUpdate = Date.now()
  return flagsCache
}

export async function isFeatureEnabled(request: NextRequest, flagName: string, userId?: string): Promise<boolean> {
  const flags = await getFeatureFlags(request)
  const flag = flags[flagName]

  // If flag doesn't exist, default to disabled
  if (!flag) return false

  // If globally enabled, or rollout is 100%, return true
  if (flag.is_enabled || flag.rollout_percentage === 100) return true

  // If rollout is 0%, return false
  if (flag.rollout_percentage === 0) return false

  // If there's a partial rollout, determine deterministically based on user ID
  if (userId) {
    // Simple hash of userId to determine if they fall within rollout percentage
    let hash = 0
    for (let i = 0; i < userId.length; i++) {
      hash = ((hash << 5) - hash) + userId.charCodeAt(i)
      hash |= 0 // Convert to 32bit int
    }
    const userPercentage = Math.abs(hash) % 100
    return userPercentage < flag.rollout_percentage
  }

  // If partial rollout but no user ID (anonymous), roll the dice randomly (not ideal for sticky sessions, but acceptable for stateless)
  return Math.random() * 100 < flag.rollout_percentage
}
