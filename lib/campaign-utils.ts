import { createClient } from '@/lib/supabase/client'
const supabase = createClient()
import { Campaign } from './types'

/**
 * Get campaign by slug
 */
export async function getCampaignBySlug(slug: string) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, cause:causes(*)')
    .eq('slug', slug)
    .single()

  if (error) throw error
  return data
}

/**
 * Get featured campaigns
 */
export async function getFeaturedCampaigns(limit = 6) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, cause:causes(*)')
    .eq('status', 'active')
    .eq('featured', true)
    .limit(limit)

  if (error) throw error
  return data
}

/**
 * Get campaigns by cause
 */
export async function getCampaignsByCause(causeId: string) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, cause:causes(*)')
    .eq('cause_id', causeId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

/**
 * Search campaigns
 */
export async function searchCampaigns(term: string) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, cause:causes(*)')
    .eq('status', 'active')
    .or(
      `title.ilike.%${term}%,description.ilike.%${term}%,long_description.ilike.%${term}%`
    )

  if (error) throw error
  return data
}

/**
 * Get campaigns with highest donation progress
 */
export async function getTopCampaigns(limit = 10) {
  const { data, error } = await supabase
    .from('campaigns')
    .select('*, cause:causes(*)')
    .eq('status', 'active')
    .order('raised_amount', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data
}

/**
 * Create a campaign (admin only)
 */
export async function createCampaign(
  causeId: string,
  title: string,
  description: string,
  goalAmount?: number,
  imageUrl?: string
) {
  const slug = title.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now()

  const { data, error } = await supabase
    .from('campaigns')
    .insert({
      cause_id: causeId,
      title,
      slug,
      description,
      goal_amount: goalAmount ? Math.round(goalAmount * 100) : null,
      image_url: imageUrl,
      status: 'active',
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Update campaign
 */
export async function updateCampaign(
  campaignId: string,
  updates: Partial<Campaign>
) {
  const { data, error } = await supabase
    .from('campaigns')
    .update(updates)
    .eq('id', campaignId)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Get campaign donations summary
 */
export async function getCampaignDonationsSummary(campaignId: string) {
  const { data, error } = await supabase
    .from('donations')
    .select('amount, status')
    .eq('campaign_id', campaignId)
    .eq('status', 'succeeded')

  if (error) throw error

  const total = data?.reduce((sum, d) => sum + d.amount, 0) || 0
  const count = data?.length || 0

  return {
    totalRaised: total,
    donationCount: count,
    averageDonation: count > 0 ? Math.round(total / count) : 0,
  }
}

/**
 * Get recent donations for a campaign
 */
export async function getRecentCampaignDonations(
  campaignId: string,
  limit = 5
) {
  const { data, error } = await supabase
    .from('donations')
    .select('*, user:users(display_name, avatar_url)')
    .eq('campaign_id', campaignId)
    .eq('status', 'succeeded')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data
}
