import { createDatabaseClient } from '@/lib/postgres'
import crypto from 'crypto'
import { z } from 'zod'

const database = createDatabaseClient()

export interface NGODataFeed {
  feedType: 'AID_CENTERS' | 'RESOURCES' | 'PERSONNEL' | 'NEEDS'
  data: unknown[]
  timestamp: Date
}

const optionalText = z.string().trim().optional().nullable()
const optionalCoordinate = z.number().finite().optional().nullable()

const aidCenterSchema = z.object({
  name: z.string().trim().min(1).max(200),
  type: optionalText,
  location: optionalText,
  latitude: optionalCoordinate,
  longitude: optionalCoordinate,
  address: optionalText,
  phone: optionalText,
  description: optionalText,
  capacity: z.number().finite().nonnegative().optional().nullable(),
  services: z.array(z.string().trim().min(1)).optional(),
})

const resourceSchema = z.object({
  type: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(200),
  quantity: z.number().finite().nonnegative(),
  unit: z.string().trim().min(1).max(50),
  latitude: optionalCoordinate,
  longitude: optionalCoordinate,
  description: optionalText,
})

const personnelSchema = z.object({
  name: z.string().trim().min(1).max(200),
  expertise: z.array(z.string().trim().min(1)).optional(),
  languages: z.array(z.string().trim().min(1)).optional(),
  phone: optionalText,
  available: z.boolean().optional(),
})

const needSchema = z.object({
  type: z.string().trim().min(1).max(100),
  quantity: z.number().finite().nonnegative(),
  urgency: optionalText,
  latitude: optionalCoordinate,
  longitude: optionalCoordinate,
  description: optionalText,
})

// Generate API credentials for NGO
export async function createNGOAPICredentials(
  organizationId: string
): Promise<{ apiKey: string; apiSecret: string; endpoint: string }> {
  try {
    const apiKey = `accord_${crypto.randomBytes(16).toString('hex')}`
    const apiSecret = crypto.randomBytes(32).toString('hex')
    const endpoint = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/ngo/ingest`

    const { error } = await database.from('ngo_integrations').insert({
      organization_id: organizationId,
      api_key: apiKey,
      api_secret: apiSecret,
      endpoint_url: endpoint,
      data_sync_enabled: true,
      sync_frequency: 'REAL_TIME',
    })

    if (error) throw error

    return { apiKey, apiSecret, endpoint }
  } catch (error) {
    console.error('[NGO Integration] Credentials error:', error)
    throw error
  }
}

// Ingest NGO data
export async function ingestNGOData(apiKey: string, data: NGODataFeed): Promise<void> {
  try {
    // Verify API key
    const { data: integration, error: verifyError } = await database
      .from('ngo_integrations')
      .select('id, organization_id')
      .eq('api_key', apiKey)
      .single()

    if (verifyError || !integration) {
      throw new Error('Invalid API key')
    }

    // Ingest data based on type
    switch (data.feedType) {
      case 'AID_CENTERS':
        await ingestAidCenters(integration.organization_id, data.data)
        break
      case 'RESOURCES':
        await ingestResources(integration.organization_id, data.data)
        break
      case 'PERSONNEL':
        await ingestPersonnel(integration.organization_id, data.data)
        break
      case 'NEEDS':
        await ingestNeeds(integration.organization_id, data.data)
        break
    }

    // Log ingestion
    await database.from('ngo_data_feeds').insert({
      ngo_integration_id: integration.id,
      feed_type: data.feedType,
      feed_format: 'JSON',
      last_ingested_data: data.data,
      record_count: data.data.length,
      last_ingestion_at: new Date(),
    })

    // Update sync status
    await database
      .from('ngo_integrations')
      .update({ last_sync_at: new Date(), sync_status: 'ACTIVE' })
      .eq('id', integration.id)
  } catch (error) {
    console.error('[NGO Integration] Ingestion error:', error)
    throw error
  }
}

async function ingestAidCenters(orgId: string, input: unknown[]): Promise<void> {
  const centers = z.array(aidCenterSchema).parse(input)
  const records = centers.map((center) => ({
    organization_id: orgId,
    name: center.name,
    type: center.type || 'SHELTER',
    location_name: center.location,
    location_lat: center.latitude,
    location_lon: center.longitude,
    address: center.address,
    phone: center.phone,
    description: center.description,
    capacity: center.capacity,
    services: center.services || [],
    status: 'ACTIVE',
  }))

  const { error } = await database.from('aid_centers').upsert(records, { onConflict: 'name,organization_id' })

  if (error) throw error
}

async function ingestResources(orgId: string, input: unknown[]): Promise<void> {
  const resources = z.array(resourceSchema).parse(input)
  const records = resources.map((res) => ({
    organization_id: orgId,
    resource_type: res.type,
    name: res.name,
    quantity: res.quantity,
    unit: res.unit,
    location_lat: res.latitude,
    location_lon: res.longitude,
    availability: 'AVAILABLE',
    description: res.description,
  }))

  const { error } = await database.from('supply_providers').upsert(records)

  if (error) throw error
}

async function ingestPersonnel(orgId: string, input: unknown[]): Promise<void> {
  const personnel = z.array(personnelSchema).parse(input)
  const records = personnel.map((person) => ({
    organization_id: orgId,
    full_name: person.name,
    expertise: person.expertise || [],
    languages: person.languages || ['en'],
    phone: person.phone,
    availability: person.available ? 'AVAILABLE' : 'UNAVAILABLE',
    status: 'ACTIVE',
  }))

  const { error } = await database.from('mentors').upsert(records)

  if (error) throw error
}

async function ingestNeeds(orgId: string, input: unknown[]): Promise<void> {
  const needs = z.array(needSchema).parse(input)
  const records = needs.map((need) => ({
    organization_id: orgId,
    supply_type: need.type,
    quantity_needed: need.quantity,
    urgency: need.urgency || 'MEDIUM',
    location_lat: need.latitude,
    location_lon: need.longitude,
    status: 'OPEN',
    description: need.description,
  }))

  const { error } = await database.from('supply_matching').upsert(records)

  if (error) throw error
}

// Real-time sync management
export async function scheduleSyncJob(integrationId: string, frequency: string): Promise<void> {
  // In production: Use Bull, Agenda, or similar for job scheduling

  const intervals: Record<string, number> = {
    REAL_TIME: 60000, // 1 minute
    HOURLY: 3600000,
    DAILY: 86400000,
  }

  const interval = intervals[frequency] || intervals.HOURLY

  setInterval(async () => {
    await syncNGOData(integrationId)
  }, interval)
}

async function syncNGOData(integrationId: string): Promise<void> {
  try {
    const { data: integration } = await database
      .from('ngo_integrations')
      .select('*')
      .eq('id', integrationId)
      .single()

    if (!integration || !integration.data_sync_enabled) return

    // Fetch latest data from NGO endpoint (if they provide it)
    // This is a webhook-style pattern where NGO pushes data

    console.log(`[NGO Integration] Syncing data for integration: ${integrationId}`)
  } catch (error) {
    console.error('[NGO Integration] Sync error:', error)
  }
}

// Verify NGO credentials against official registries
export async function verifyNGORegistration(
  organizationId: string,
  registrationNumber: string,
  country: string
): Promise<boolean> {
  if (!organizationId.trim() || !registrationNumber.trim() || !country.trim()) return false

  console.warn('[NGO Integration] Official registry verification is not configured.')
  return false
}
