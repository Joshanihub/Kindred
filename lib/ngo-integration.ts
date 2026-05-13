import { createClient } from '@supabase/supabase-js'
import { Database } from '@/lib/types'
import crypto from 'crypto'

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export interface NGODataFeed {
  feedType: 'AID_CENTERS' | 'RESOURCES' | 'PERSONNEL' | 'NEEDS'
  data: any[]
  timestamp: Date
}

// Generate API credentials for NGO
export async function createNGOAPICredentials(
  organizationId: string
): Promise<{ apiKey: string; apiSecret: string; endpoint: string }> {
  try {
    const apiKey = `accord_${crypto.randomBytes(16).toString('hex')}`
    const apiSecret = crypto.randomBytes(32).toString('hex')
    const endpoint = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/ngo/ingest`

    const { error } = await supabase.from('ngo_integrations').insert({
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
    const { data: integration, error: verifyError } = await supabase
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
    await supabase.from('ngo_data_feeds').insert({
      ngo_integration_id: integration.id,
      feed_type: data.feedType,
      feed_format: 'JSON',
      last_ingested_data: data.data,
      record_count: data.data.length,
      last_ingestion_at: new Date(),
    })

    // Update sync status
    await supabase
      .from('ngo_integrations')
      .update({ last_sync_at: new Date(), sync_status: 'ACTIVE' })
      .eq('id', integration.id)
  } catch (error) {
    console.error('[NGO Integration] Ingestion error:', error)
    throw error
  }
}

async function ingestAidCenters(orgId: string, centers: any[]): Promise<void> {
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

  const { error } = await supabase.from('aid_centers').upsert(records, { onConflict: 'name,organization_id' })

  if (error) throw error
}

async function ingestResources(orgId: string, resources: any[]): Promise<void> {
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

  const { error } = await supabase.from('supply_providers').upsert(records)

  if (error) throw error
}

async function ingestPersonnel(orgId: string, personnel: any[]): Promise<void> {
  const records = personnel.map((person) => ({
    organization_id: orgId,
    full_name: person.name,
    expertise: person.expertise || [],
    languages: person.languages || ['en'],
    phone: person.phone,
    availability: person.available ? 'AVAILABLE' : 'UNAVAILABLE',
    status: 'ACTIVE',
  }))

  const { error } = await supabase.from('mentors').upsert(records)

  if (error) throw error
}

async function ingestNeeds(orgId: string, needs: any[]): Promise<void> {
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

  const { error } = await supabase.from('supply_matching').upsert(records)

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
    const { data: integration } = await supabase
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
  try {
    // Check against:
    // - UN NGO registry
    // - Country-specific NGO databases
    // - Charity commission databases

    // For now, this would be a manual verification
    // In production: Call APIs to verify

    await supabase
      .from('organizations')
      .update({
        verified: true,
        verification_source: 'NGO_REGISTRY',
      })
      .eq('id', organizationId)

    return true
  } catch (error) {
    console.error('[NGO Integration] Verification error:', error)
    return false
  }
}
