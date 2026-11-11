import { z } from 'zod'
import { withUserContext } from '@/lib/neon'

export interface FeatureFlag {
  id: string
  name: string
  is_enabled: boolean
  rollout_percentage: number
}

const featureFlagSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  is_enabled: z.boolean(),
  rollout_percentage: z.number().int().min(0).max(100),
})

const CACHE_TTL_MS = 60_000
let flagsCache: Record<string, FeatureFlag> | null = null
let lastCacheUpdate = 0

export async function getFeatureFlags(): Promise<Record<string, FeatureFlag>> {
  if (flagsCache !== null && Date.now() - lastCacheUpdate < CACHE_TTL_MS) {
    return flagsCache
  }

  const { rows } = await withUserContext(null, (client) => client.query<FeatureFlag>(
    `SELECT id, name, is_enabled, rollout_percentage
     FROM public.feature_flags
     ORDER BY name`,
  ))
  const validatedFlags = z.array(featureFlagSchema).parse(rows)
  const nextCache: Record<string, FeatureFlag> = {}

  for (const flag of validatedFlags) {
    nextCache[flag.name] = flag
  }

  flagsCache = nextCache
  lastCacheUpdate = Date.now()
  return nextCache
}

export async function isFeatureEnabled(flagName: string, userId?: string): Promise<boolean> {
  const flags = await getFeatureFlags()
  const flag = flags[flagName]

  if (!flag) return false
  if (flag.is_enabled || flag.rollout_percentage === 100) return true
  if (flag.rollout_percentage === 0) return false

  if (userId) {
    let hash = 0
    for (let index = 0; index < userId.length; index += 1) {
      hash = ((hash << 5) - hash) + userId.charCodeAt(index)
      hash |= 0
    }
    return Math.abs(hash) % 100 < flag.rollout_percentage
  }

  return Math.random() * 100 < flag.rollout_percentage
}
