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
  role: string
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
  status: string
  featured: boolean
  verified_source: string | null
  source_url: string | null
  end_date?: string | null
  organization?: string | null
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
  stripe_checkout_session_id?: string | null
  stripe_charge_id?: string | null
  stripe_receipt_url?: string | null
  failure_code?: string | null
  failure_message?: string | null
  refunded_amount?: number
  refund_reason?: string | null
  status: string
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
  status: string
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
  status: string
  moderated_by: string | null
  created_at: string
}

export type CommunityReply = {
  id: string
  post_id: string
  user_id: string | null
  content: string
  is_anonymous: boolean
  status: string
  moderated_by: string | null
  created_at: string
}

export type ModerationFlag = {
  id: string
  content_type: string
  content_id: string
  reported_by: string | null
  reason: string
  status: string
  action_taken: string | null
  reviewed_by: string | null
  created_at: string
}

export type { Database } from './database.types'

export type Volunteer = VolunteerEvent
export type Community = CommunityGroup
export type Post = CommunityPost

export type Mentor = {
  id: string
  user_id?: string | null
  name?: string | null
  bio?: string | null
  expertise_area?: string | null
  languages?: string[] | null
  availability?: string | null
  rating?: number | null
  verification_status?: string | null
  created_at?: string | null
  updated_at?: string | null
  [key: string]: unknown
}

export type CrisisAlert = {
  id: string
  title: string
  description?: string | null
  severity?: string | null
  status?: string | null
  theme?: string | null
  location_name?: string | null
  latitude?: number | null
  longitude?: number | null
  source_url?: string | null
  created_at?: string | null
  updated_at?: string | null
  [key: string]: unknown
}
