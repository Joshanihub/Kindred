import { createClient } from '@/lib/supabase/client'
const supabase = createClient()

/**
 * Get all active community groups
 */
export async function getCommunityGroups() {
  const { data, error } = await supabase
    .from('community_groups')
    .select('*')
    .eq('active', true)
    .order('member_count', { ascending: false })

  if (error) throw error
  return data
}

/**
 * Get groups by cause
 */
export async function getGroupsByCause(causeId: string) {
  const { data, error } = await supabase
    .from('community_groups')
    .select('*')
    .eq('cause_id', causeId)
    .eq('active', true)

  if (error) throw error
  return data
}

/**
 * Get group by ID with members
 */
export async function getGroupWithMembers(groupId: string) {
  const { data, error } = await supabase
    .from('community_groups')
    .select(
      '*, members:community_memberships(*, user:users(display_name, avatar_url))'
    )
    .eq('id', groupId)
    .single()

  if (error) throw error
  return data
}

/**
 * Create a community group
 */
export async function createCommunityGroup(
  userId: string,
  name: string,
  description?: string,
  location?: string,
  causeId?: string
) {
  const { data, error } = await supabase
    .from('community_groups')
    .insert({
      name,
      description,
      location,
      cause_id: causeId,
      created_by: userId,
      member_count: 1,
      active: true,
    })
    .select()
    .single()

  if (error) throw error

  // Add creator as member
  await supabase.from('community_memberships').insert({
    group_id: data.id,
    user_id: userId,
    role: 'admin',
  })

  return data
}

/**
 * Join a community group
 */
export async function joinCommunityGroup(groupId: string, userId: string) {
  const { data, error } = await supabase
    .from('community_memberships')
    .insert({
      group_id: groupId,
      user_id: userId,
      role: 'member',
    })
    .select()
    .single()

  if (error) throw error

  // Increment member count
  await supabase.rpc('increment_group_members', { group_id: groupId })

  return data
}

/**
 * Get user's community groups
 */
export async function getUserCommunityGroups(userId: string) {
  const { data, error } = await supabase
    .from('community_memberships')
    .select('*, group:community_groups(*)')
    .eq('user_id', userId)

  if (error) throw error
  return data
}

/**
 * Get approved posts in a group
 */
export async function getGroupPosts(groupId: string) {
  const { data, error } = await supabase
    .from('community_posts')
    .select('*, author:users(display_name, avatar_url)')
    .eq('group_id', groupId)
    .eq('status', 'approved')
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

/**
 * Create a community post
 */
export async function createCommunityPost(
  groupId: string,
  userId: string | null,
  title: string,
  content: string,
  isAnonymous = true,
  language = 'en'
) {
  const { data, error } = await supabase
    .from('community_posts')
    .insert({
      group_id: groupId,
      user_id: isAnonymous ? null : userId,
      title,
      content,
      is_anonymous: isAnonymous,
      language,
      status: 'pending', // Require moderation
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Search community groups
 */
export async function searchCommunityGroups(term: string) {
  const { data, error } = await supabase
    .from('community_groups')
    .select('*')
    .eq('active', true)
    .or(`name.ilike.%${term}%,description.ilike.%${term}%,location.ilike.%${term}%`)

  if (error) throw error
  return data
}

/**
 * Flag content for moderation
 */
export async function flagContent(
  contentType: 'post' | 'reply' | 'donation_message',
  contentId: string,
  reason: string,
  reportedBy?: string
) {
  const { data, error } = await supabase
    .from('moderation_flags')
    .insert({
      content_type: contentType,
      content_id: contentId,
      reason,
      reported_by: reportedBy,
      status: 'pending',
    })
    .select()
    .single()

  if (error) throw error
  return data
}
