export type User = {
  id: string
  email: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  country_code: string | null
  language: string
  is_volunteer: boolean
  is_verified: boolean
  role: 'user' | 'moderator' | 'admin'
  created_at: string
  updated_at: string
}

export type Cause = {
  id: string
  slug: string
  name: string
  description: string | null
  icon_url: string | null
  color_hex: string | null
  active: boolean
  created_at: string
}

export type Campaign = {
  id: string
  cause_id: string
  title: string
  slug: string
  description: string | null
  long_description: string | null
  image_url: string | null
  goal_amount: number | null
  raised_amount: number
  status: 'active' | 'paused' | 'completed' | 'archived'
  featured: boolean
  verified_source: string | null
  source_url: string | null
  created_by: string
  created_at: string
  updated_at: string
}

export type AwarenessUpdate = {
  id: string
  cause_id: string
  title: string
  content: string
  summary: string | null
  source_id: string | null
  source_name: string | null
  source_url: string | null
  verified: boolean
  featured: boolean
  impact_metric: string | null
  published_at: string | null
  created_at: string
}

export type Donation = {
  id: string
  user_id: string | null
  campaign_id: string
  amount: number
  currency: string
  stripe_payment_intent_id: string | null
  status: 'pending' | 'succeeded' | 'failed' | 'refunded'
  anonymous: boolean
  message: string | null
  created_at: string
  updated_at: string
}

export type VolunteerEvent = {
  id: string
  cause_id: string
  title: string
  description: string | null
  location: string | null
  event_date: string | null
  duration_minutes: number | null
  needed_volunteers: number
  confirmed_volunteers: number
  impact_description: string | null
  created_by: string
  created_at: string
}

export type VolunteerRegistration = {
  id: string
  event_id: string
  user_id: string
  status: 'registered' | 'attended' | 'cancelled'
  hours_logged: number | null
  created_at: string
}

export type CommunityGroup = {
  id: string
  name: string
  description: string | null
  location: string | null
  cause_id: string | null
  created_by: string
  member_count: number
  active: boolean
  created_at: string
}

export type CommunityPost = {
  id: string
  group_id: string
  user_id: string | null
  title: string
  content: string
  is_anonymous: boolean
  language: string
  status: 'pending' | 'approved' | 'rejected'
  moderated_by: string | null
  created_at: string
}

export type CommunityReply = {
  id: string
  post_id: string
  user_id: string | null
  content: string
  is_anonymous: boolean
  status: 'pending' | 'approved' | 'rejected'
  moderated_by: string | null
  created_at: string
}

export type ModerationFlag = {
  id: string
  content_type: 'post' | 'reply' | 'donation_message'
  content_id: string
  reported_by: string | null
  reason: string
  status: 'pending' | 'reviewing' | 'resolved' | 'dismissed'
  action_taken: string | null
  reviewed_by: string | null
  created_at: string
}
