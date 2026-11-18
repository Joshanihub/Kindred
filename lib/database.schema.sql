-- ACCORD Database Schema
-- Run these SQL commands in Legacy integration to set up the database

-- ==================== USERS & AUTH ====================

-- Users table (extends Legacy integration auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  country_code VARCHAR(2),
  language VARCHAR(5) DEFAULT 'en',
  is_volunteer BOOLEAN DEFAULT FALSE,
  is_verified BOOLEAN DEFAULT FALSE,
  role TEXT DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==================== CAUSES & CAMPAIGNS ====================

-- Causes (Conflict, Health, Poverty, Displacement, Environment)
CREATE TABLE IF NOT EXISTS public.causes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon_url TEXT,
  color_hex TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Campaigns (specific fundraising/awareness efforts)
CREATE TABLE IF NOT EXISTS public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cause_id UUID NOT NULL REFERENCES public.causes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  long_description TEXT,
  image_url TEXT,
  goal_amount BIGINT, -- in cents
  raised_amount BIGINT DEFAULT 0,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  featured BOOLEAN DEFAULT FALSE,
  verified_source TEXT,
  source_url TEXT,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==================== AWARENESS CONTENT ====================

-- Update sources (trusted calendars, editorial sources)
CREATE TABLE IF NOT EXISTS public.update_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  url TEXT,
  api_key TEXT, -- encrypted
  source_type TEXT CHECK (source_type IN ('rss', 'api', 'manual', 'calendar')),
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Daily awareness updates (curated news/context)
CREATE TABLE IF NOT EXISTS public.awareness_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cause_id UUID NOT NULL REFERENCES public.causes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  summary TEXT,
  source_id UUID REFERENCES public.update_sources(id),
  source_name TEXT,
  source_url TEXT,
  verified BOOLEAN DEFAULT FALSE,
  featured BOOLEAN DEFAULT FALSE,
  impact_metric TEXT, -- e.g., "1.2M people affected"
  published_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==================== DONATIONS & TRANSACTIONS ====================

-- Donations
CREATE TABLE IF NOT EXISTS public.donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  amount BIGINT NOT NULL, -- in cents
  currency VARCHAR(3) DEFAULT 'USD',
  stripe_payment_intent_id TEXT UNIQUE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  anonymous BOOLEAN DEFAULT FALSE,
  message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==================== VOLUNTEERING ====================

-- Volunteer opportunities
CREATE TABLE IF NOT EXISTS public.volunteer_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cause_id UUID NOT NULL REFERENCES public.causes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  event_date TIMESTAMP WITH TIME ZONE,
  duration_minutes INTEGER,
  needed_volunteers INTEGER DEFAULT 1,
  confirmed_volunteers INTEGER DEFAULT 0,
  impact_description TEXT,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Volunteer registrations
CREATE TABLE IF NOT EXISTS public.volunteer_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.volunteer_events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'registered' CHECK (status IN ('registered', 'attended', 'cancelled')),
  hours_logged DECIMAL(5,2),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(event_id, user_id)
);

-- ==================== COMMUNITY ====================

-- Community spaces (local organizing groups)
CREATE TABLE IF NOT EXISTS public.community_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  location TEXT,
  cause_id UUID REFERENCES public.causes(id),
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  member_count INTEGER DEFAULT 1,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Community group memberships
CREATE TABLE IF NOT EXISTS public.community_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' CHECK (role IN ('member', 'moderator', 'admin')),
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(group_id, user_id)
);

-- Community posts (anonymous, moderated)
CREATE TABLE IF NOT EXISTS public.community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_anonymous BOOLEAN DEFAULT TRUE,
  language VARCHAR(5) DEFAULT 'en',
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  moderated_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Community post replies
CREATE TABLE IF NOT EXISTS public.community_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  is_anonymous BOOLEAN DEFAULT TRUE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  moderated_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==================== MODERATION ====================

-- Moderation flags
CREATE TABLE IF NOT EXISTS public.moderation_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type TEXT NOT NULL CHECK (content_type IN ('post', 'reply', 'donation_message')),
  content_id UUID NOT NULL,
  reported_by UUID REFERENCES public.users(id),
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  action_taken TEXT,
  reviewed_by UUID REFERENCES public.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==================== INDEXES & RLS ====================

-- Create indexes for performance
CREATE INDEX idx_campaigns_cause_id ON public.campaigns(cause_id);
CREATE INDEX idx_campaigns_status ON public.campaigns(status);
CREATE INDEX idx_awareness_updates_cause_id ON public.awareness_updates(cause_id);
CREATE INDEX idx_awareness_updates_created_at ON public.awareness_updates(created_at DESC);
CREATE INDEX idx_donations_campaign_id ON public.donations(campaign_id);
CREATE INDEX idx_donations_user_id ON public.donations(user_id);
CREATE INDEX idx_donations_stripe_id ON public.donations(stripe_payment_intent_id);
CREATE INDEX idx_volunteer_registrations_user_id ON public.volunteer_registrations(user_id);
CREATE INDEX idx_community_posts_group_id ON public.community_posts(group_id);
CREATE INDEX idx_community_posts_status ON public.community_posts(status);
CREATE INDEX idx_community_memberships_user_id ON public.community_memberships(user_id);

-- ==================== ROW LEVEL SECURITY ====================

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.awareness_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_replies ENABLE ROW LEVEL SECURITY;

-- Users can view other users' public info
CREATE POLICY "users_public_read" ON public.users
  FOR SELECT USING (true);

-- Users can update only their own profile
CREATE POLICY "users_self_update" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Public campaigns are readable by everyone
CREATE POLICY "campaigns_public_read" ON public.campaigns
  FOR SELECT USING (status != 'archived');

-- Only campaign creators can update their campaigns
CREATE POLICY "campaigns_creator_update" ON public.campaigns
  FOR UPDATE USING (auth.uid() = created_by);

-- Only admins can insert campaigns
CREATE POLICY "campaigns_admin_insert" ON public.campaigns
  FOR INSERT WITH CHECK (
    EXISTS(SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
  );

-- Everyone can read awareness updates
CREATE POLICY "awareness_updates_read" ON public.awareness_updates
  FOR SELECT USING (true);

-- Users can view their own donations
CREATE POLICY "donations_read" ON public.donations
  FOR SELECT USING (auth.uid() = user_id OR auth.uid() IN (
    SELECT id FROM public.users WHERE role = 'admin'
  ));

-- Users can create donations
CREATE POLICY "donations_insert" ON public.donations
  FOR INSERT WITH CHECK (
    auth.uid() = user_id OR user_id IS NULL -- anonymous donations allowed
  );

-- Community posts - users can read approved posts
CREATE POLICY "community_posts_read" ON public.community_posts
  FOR SELECT USING (
    status = 'approved' OR 
    auth.uid() = user_id OR
    auth.uid() IN (SELECT id FROM public.users WHERE role IN ('admin', 'moderator'))
  );

-- Users can create posts in groups they're members of
CREATE POLICY "community_posts_insert" ON public.community_posts
  FOR INSERT WITH CHECK (
    auth.uid() IN (
      SELECT user_id FROM public.community_memberships WHERE group_id = community_posts.group_id
    ) OR
    auth.uid() IN (SELECT id FROM public.users WHERE role = 'admin')
  );
