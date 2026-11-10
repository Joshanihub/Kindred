CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  display_name text,
  avatar_url text,
  bio text,
  country_code varchar(2),
  language varchar(5) NOT NULL DEFAULT 'en',
  phone_number text UNIQUE,
  location text,
  skills text[] NOT NULL DEFAULT ARRAY[]::text[],
  languages text[] NOT NULL DEFAULT ARRAY[]::text[],
  emergency_contact_name text,
  emergency_contact_phone text,
  is_volunteer boolean NOT NULL DEFAULT false,
  is_verified boolean NOT NULL DEFAULT false,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = public.current_user_id()
      AND role = 'admin'
  )
$$;

CREATE OR REPLACE FUNCTION public.is_moderator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = public.current_user_id()
      AND role IN ('admin', 'moderator')
  )
$$;

CREATE TABLE IF NOT EXISTS public.causes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  icon_url text,
  color_hex text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cause_id uuid NOT NULL REFERENCES public.causes(id) ON DELETE CASCADE,
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  long_description text,
  image_url text,
  goal_amount bigint,
  raised_amount bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  featured boolean NOT NULL DEFAULT false,
  verified_source text,
  source_url text,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.update_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text,
  api_key text,
  source_type text CHECK (source_type IN ('rss', 'api', 'manual', 'calendar')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.awareness_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cause_id uuid NOT NULL REFERENCES public.causes(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  summary text,
  source_id uuid REFERENCES public.update_sources(id),
  source_name text,
  source_url text,
  verified boolean NOT NULL DEFAULT false,
  featured boolean NOT NULL DEFAULT false,
  impact_metric text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  amount bigint NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL DEFAULT 'USD',
  stripe_payment_intent_id text UNIQUE,
  stripe_checkout_session_id text UNIQUE,
  stripe_charge_id text,
  stripe_receipt_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  failure_code text,
  failure_message text,
  refunded_amount bigint NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  refund_reason text,
  anonymous boolean NOT NULL DEFAULT false,
  message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.volunteer_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cause_id uuid NOT NULL REFERENCES public.causes(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  location text,
  event_date timestamptz,
  duration_minutes integer,
  needed_volunteers integer NOT NULL DEFAULT 1 CHECK (needed_volunteers > 0),
  confirmed_volunteers integer NOT NULL DEFAULT 0 CHECK (confirmed_volunteers >= 0),
  impact_description text,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.volunteer_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.volunteer_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'attended', 'cancelled')),
  hours_logged numeric(5, 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.community_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  location text,
  cause_id uuid REFERENCES public.causes(id),
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  member_count integer NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'moderator', 'admin')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  title text NOT NULL,
  content text NOT NULL,
  is_anonymous boolean NOT NULL DEFAULT true,
  language varchar(5) NOT NULL DEFAULT 'en',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  moderated_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  content text NOT NULL,
  is_anonymous boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  moderated_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.moderation_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type text NOT NULL CHECK (content_type IN ('post', 'reply', 'donation_message')),
  content_id uuid NOT NULL,
  reported_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  action_taken text,
  reviewed_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaigns_cause_id ON public.campaigns(cause_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON public.campaigns(status);
CREATE INDEX IF NOT EXISTS idx_awareness_updates_cause_id ON public.awareness_updates(cause_id);
CREATE INDEX IF NOT EXISTS idx_awareness_updates_created_at ON public.awareness_updates(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_donations_campaign_id ON public.donations(campaign_id);
CREATE INDEX IF NOT EXISTS idx_donations_user_id ON public.donations(user_id);
CREATE INDEX IF NOT EXISTS idx_donations_stripe_payment_intent_id ON public.donations(stripe_payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_volunteer_registrations_user_id ON public.volunteer_registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_group_id ON public.community_posts(group_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_status ON public.community_posts(status);
CREATE INDEX IF NOT EXISTS idx_community_memberships_user_id ON public.community_memberships(user_id);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.causes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.update_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.awareness_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_flags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_owner_read ON public.users;
CREATE POLICY users_owner_read ON public.users
  FOR SELECT USING (id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS users_owner_insert ON public.users;
CREATE POLICY users_owner_insert ON public.users
  FOR INSERT WITH CHECK (id = public.current_user_id() OR public.is_admin());
DROP POLICY IF EXISTS users_owner_update ON public.users;
CREATE POLICY users_owner_update ON public.users
  FOR UPDATE USING (id = public.current_user_id() OR public.is_admin())
  WITH CHECK (id = public.current_user_id() OR public.is_admin());

DROP POLICY IF EXISTS causes_active_read ON public.causes;
CREATE POLICY causes_active_read ON public.causes
  FOR SELECT USING (active OR public.is_moderator());

DROP POLICY IF EXISTS campaigns_public_read ON public.campaigns;
CREATE POLICY campaigns_public_read ON public.campaigns
  FOR SELECT USING (status <> 'archived' OR public.is_moderator());
DROP POLICY IF EXISTS campaigns_admin_insert ON public.campaigns;
CREATE POLICY campaigns_admin_insert ON public.campaigns
  FOR INSERT WITH CHECK (public.is_moderator());
DROP POLICY IF EXISTS campaigns_creator_update ON public.campaigns;
CREATE POLICY campaigns_creator_update ON public.campaigns
  FOR UPDATE USING (created_by = public.current_user_id() OR public.is_moderator())
  WITH CHECK (created_by = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS awareness_updates_public_read ON public.awareness_updates;
CREATE POLICY awareness_updates_public_read ON public.awareness_updates
  FOR SELECT USING (true);
DROP POLICY IF EXISTS awareness_updates_moderator_write ON public.awareness_updates;
CREATE POLICY awareness_updates_moderator_write ON public.awareness_updates
  FOR ALL USING (public.is_moderator()) WITH CHECK (public.is_moderator());

DROP POLICY IF EXISTS donations_owner_read ON public.donations;
CREATE POLICY donations_owner_read ON public.donations
  FOR SELECT USING (user_id = public.current_user_id() OR public.is_admin());
DROP POLICY IF EXISTS donations_owner_insert ON public.donations;
CREATE POLICY donations_owner_insert ON public.donations
  FOR INSERT WITH CHECK (user_id = public.current_user_id() OR user_id IS NULL);
DROP POLICY IF EXISTS donations_owner_update_pending ON public.donations;
CREATE POLICY donations_owner_update_pending ON public.donations
  FOR UPDATE USING (user_id = public.current_user_id() AND status = 'pending')
  WITH CHECK (user_id = public.current_user_id());

DROP POLICY IF EXISTS volunteer_events_public_read ON public.volunteer_events;
CREATE POLICY volunteer_events_public_read ON public.volunteer_events
  FOR SELECT USING (true);
DROP POLICY IF EXISTS volunteer_events_owner_write ON public.volunteer_events;
CREATE POLICY volunteer_events_owner_write ON public.volunteer_events
  FOR ALL USING (created_by = public.current_user_id() OR public.is_moderator())
  WITH CHECK (created_by = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS volunteer_registrations_owner_manage ON public.volunteer_registrations;
CREATE POLICY volunteer_registrations_owner_manage ON public.volunteer_registrations
  FOR ALL USING (user_id = public.current_user_id() OR public.is_moderator())
  WITH CHECK (user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS community_groups_active_read ON public.community_groups;
CREATE POLICY community_groups_active_read ON public.community_groups
  FOR SELECT USING (active OR public.is_moderator());
DROP POLICY IF EXISTS community_groups_owner_manage ON public.community_groups;
CREATE POLICY community_groups_owner_manage ON public.community_groups
  FOR ALL USING (created_by = public.current_user_id() OR public.is_moderator())
  WITH CHECK (created_by = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS community_memberships_owner_read ON public.community_memberships;
CREATE POLICY community_memberships_owner_read ON public.community_memberships
  FOR SELECT USING (user_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS community_memberships_owner_insert ON public.community_memberships;
CREATE POLICY community_memberships_owner_insert ON public.community_memberships
  FOR INSERT WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS community_memberships_owner_delete ON public.community_memberships;
CREATE POLICY community_memberships_owner_delete ON public.community_memberships
  FOR DELETE USING (user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS community_posts_visible ON public.community_posts;
CREATE POLICY community_posts_visible ON public.community_posts
  FOR SELECT USING (status = 'approved' OR user_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS community_posts_author_insert ON public.community_posts;
CREATE POLICY community_posts_author_insert ON public.community_posts
  FOR INSERT WITH CHECK (
    user_id = public.current_user_id()
    AND EXISTS (
      SELECT 1 FROM public.community_memberships
      WHERE group_id = community_posts.group_id
        AND user_id = public.current_user_id()
    )
  );
DROP POLICY IF EXISTS community_posts_author_update ON public.community_posts;
CREATE POLICY community_posts_author_update ON public.community_posts
  FOR UPDATE USING (user_id = public.current_user_id() OR public.is_moderator())
  WITH CHECK (user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS community_replies_visible ON public.community_replies;
CREATE POLICY community_replies_visible ON public.community_replies
  FOR SELECT USING (status = 'approved' OR user_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS community_replies_author_insert ON public.community_replies;
CREATE POLICY community_replies_author_insert ON public.community_replies
  FOR INSERT WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS community_replies_author_update ON public.community_replies;
CREATE POLICY community_replies_author_update ON public.community_replies
  FOR UPDATE USING (user_id = public.current_user_id() OR public.is_moderator())
  WITH CHECK (user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS moderation_flags_reporter_read ON public.moderation_flags;
CREATE POLICY moderation_flags_reporter_read ON public.moderation_flags
  FOR SELECT USING (reported_by = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS moderation_flags_reporter_insert ON public.moderation_flags;
CREATE POLICY moderation_flags_reporter_insert ON public.moderation_flags
  FOR INSERT WITH CHECK (reported_by = public.current_user_id());
DROP POLICY IF EXISTS moderation_flags_moderator_update ON public.moderation_flags;
CREATE POLICY moderation_flags_moderator_update ON public.moderation_flags
  FOR UPDATE USING (public.is_moderator()) WITH CHECK (public.is_moderator());
