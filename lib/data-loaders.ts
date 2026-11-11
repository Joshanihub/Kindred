import { createClient } from '@/lib/supabase/client'
const supabase = createClient()
import {
  Campaign,
  Cause,
  Donation,
  Community,
  Post,
  Mentor,
  CrisisAlert,
  AwarenessUpdate,
} from './types'

export async function getCampaigns(filters?: {
  cause_id?: string
  status?: string
  featured?: boolean
}): Promise<Campaign[]> {
  try {
    let query = supabase
      .from('campaigns')
      .select('*, cause:causes(*)')

    if (filters?.cause_id) {
      query = query.eq('cause_id', filters.cause_id)
    }

    if (filters?.status) {
      query = query.eq('status', filters.status)
    }

    if (filters?.featured) {
      query = query.eq('featured', true)
    }

    const { data, error } = await query.order('created_at', { ascending: false })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching campaigns:', error)
    return []
  }
}

export async function getCampaignBySlug(slug: string): Promise<Campaign | null> {
  try {
    const { data, error } = await supabase
      .from('campaigns')
      .select('*, cause:causes(*)')
      .eq('slug', slug)
      .single()

    if (error) throw error
    return data || null
  } catch (error) {
    console.error('Error fetching campaign:', error)
    return null
  }
}

export async function getCauses(): Promise<Cause[]> {
  try {
    const { data, error } = await supabase
      .from('causes')
      .select('*')
      .eq('active', true)
      .order('name', { ascending: true })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching causes:', error)
    return []
  }
}

export async function getDonations(campaignId: string, limit = 10): Promise<Donation[]> {
  try {
    const { data, error } = await supabase
      .from('donations')
      .select('*')
      .eq('campaign_id', campaignId)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching donations:', error)
    return []
  }
}

export async function getMentors(filters?: {
  expertise_area?: string
  language?: string
  availability?: string
}): Promise<Mentor[]> {
  try {
    let query = supabase
      .from('mentors')
      .select('*')
      .eq('verification_status', 'verified')

    if (filters?.expertise_area) {
      query = query.contains('expertise', [filters.expertise_area])
    }

    if (filters?.language) {
      query = query.contains('languages', [filters.language])
    }

    if (filters?.availability) {
      query = query.eq('availability_status', filters.availability)
    }

    const { data, error } = await query.order('rating', { ascending: false })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching mentors:', error)
    return []
  }
}

export async function getMentorById(id: string): Promise<Mentor | null> {
  try {
    const { data, error } = await supabase
      .from('mentors')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data || null
  } catch (error) {
    console.error('Error fetching mentor:', error)
    return null
  }
}

export async function getCommunities(): Promise<Community[]> {
  try {
    const { data, error } = await supabase
      .from('community_groups')
      .select('*')
      .eq('active', true)
      .order('created_at', { ascending: false })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching communities:', error)
    return []
  }
}

export async function getCommunityPosts(groupId: string): Promise<Post[]> {
  try {
    const { data, error } = await supabase
      .from('community_posts')
      .select('*')
      .eq('group_id', groupId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching posts:', error)
    return []
  }
}

export async function getCrisisAlerts(filters?: {
  status?: string
  theme?: string
  limit?: number
}): Promise<CrisisAlert[]> {
  try {
    let query = supabase
      .from('crisis_alerts')
      .select('*')

    if (filters?.status) {
      query = query.eq('status', filters.status)
    }

    if (filters?.theme) {
      query = query.eq('theme', filters.theme)
    }

    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(filters?.limit || 20)

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching crisis alerts:', error)
    return []
  }
}

export async function getOrganizations(filters?: {
  type?: string
  location?: string
  verification_status?: string
}): Promise<Record<string, unknown>[]> {
  try {
    let query = supabase
      .from('organizations')
      .select('*')

    if (filters?.type) {
      query = query.eq('type', filters.type)
    }

    if (filters?.verification_status) {
      query = query.eq('verification_status', filters.verification_status)
    }

    const { data, error } = await query.order('created_at', { ascending: false })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching organizations:', error)
    return []
  }
}

export async function getOrganizationById(id: string): Promise<Record<string, unknown> | null> {
  try {
    const { data, error } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    return data || null
  } catch (error) {
    console.error('Error fetching organization:', error)
    return null
  }
}

export async function getAwarenessUpdates(filters?: {
  theme?: string
  status?: string
  limit?: number
}): Promise<AwarenessUpdate[]> {
  try {
    let query = supabase
      .from('awareness_updates')
      .select('*')

    if (filters?.theme) {
      query = query.eq('theme', filters.theme)
    }

    if (filters?.status) {
      query = query.eq('status', filters.status)
    }

    const { data, error } = await query
      .order('published_at', { ascending: false })
      .limit(filters?.limit || 20)

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching awareness updates:', error)
    return []
  }
}

export async function getSkillListings(filters?: {
  category?: string
  language?: string
  limit?: number
}): Promise<Record<string, unknown>[]> {
  try {
    let query = supabase
      .from('skills_listings')
      .select('*')
      .eq('status', 'active')

    if (filters?.category) {
      query = query.eq('category', filters.category)
    }

    const { data, error } = await query
      .order('created_at', { ascending: false })
      .limit(filters?.limit || 20)

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('Error fetching skills:', error)
    return []
  }
}
