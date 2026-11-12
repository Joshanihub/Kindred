CREATE TABLE IF NOT EXISTS public.donor_impact_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  total_donated numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_donated >= 0),
  total_campaigns integer NOT NULL DEFAULT 0 CHECK (total_campaigns >= 0),
  lives_helped_estimate integer NOT NULL DEFAULT 0 CHECK (lives_helped_estimate >= 0),
  impact_score double precision,
  last_donation_date timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_donor_impact_metrics_donor
  ON public.donor_impact_metrics(donor_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.campaign_outcome_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  metric_type text NOT NULL CHECK (length(trim(metric_type)) BETWEEN 2 AND 120),
  metric_value double precision NOT NULL,
  measurement_date timestamptz NOT NULL DEFAULT now(),
  verified_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  supporting_evidence text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaign_outcome_metrics_campaign_date
  ON public.campaign_outcome_metrics(campaign_id, measurement_date DESC);

CREATE TABLE IF NOT EXISTS public.beneficiary_impact_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  beneficiary_name text,
  story_text text NOT NULL CHECK (length(trim(story_text)) BETWEEN 10 AND 5000),
  impact_type text NOT NULL CHECK (length(trim(impact_type)) BETWEEN 2 AND 120),
  before_photo_url text,
  after_photo_url text,
  created_by_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  approved_by_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  approved boolean NOT NULL DEFAULT false,
  consent_to_share boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_beneficiary_impact_stories_public
  ON public.beneficiary_impact_stories(approved, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_beneficiary_impact_stories_creator
  ON public.beneficiary_impact_stories(created_by_id, created_at DESC);

ALTER TABLE public.donor_impact_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_outcome_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beneficiary_impact_stories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS donor_impact_metrics_owner_read ON public.donor_impact_metrics;
CREATE POLICY donor_impact_metrics_owner_read ON public.donor_impact_metrics
  FOR SELECT USING (donor_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS donor_impact_metrics_moderator_manage ON public.donor_impact_metrics;
CREATE POLICY donor_impact_metrics_moderator_manage ON public.donor_impact_metrics
  FOR ALL USING (public.is_moderator()) WITH CHECK (public.is_moderator());

DROP POLICY IF EXISTS campaign_outcome_metrics_public_read ON public.campaign_outcome_metrics;
CREATE POLICY campaign_outcome_metrics_public_read ON public.campaign_outcome_metrics
  FOR SELECT USING (true);
DROP POLICY IF EXISTS campaign_outcome_metrics_moderator_manage ON public.campaign_outcome_metrics;
CREATE POLICY campaign_outcome_metrics_moderator_manage ON public.campaign_outcome_metrics
  FOR ALL USING (public.is_moderator()) WITH CHECK (public.is_moderator());

DROP POLICY IF EXISTS beneficiary_impact_stories_read ON public.beneficiary_impact_stories;
CREATE POLICY beneficiary_impact_stories_read ON public.beneficiary_impact_stories
  FOR SELECT USING (
    approved OR created_by_id = public.current_user_id() OR public.is_moderator()
  );
DROP POLICY IF EXISTS beneficiary_impact_stories_owner_insert ON public.beneficiary_impact_stories;
CREATE POLICY beneficiary_impact_stories_owner_insert ON public.beneficiary_impact_stories
  FOR INSERT WITH CHECK (created_by_id = public.current_user_id());
DROP POLICY IF EXISTS beneficiary_impact_stories_moderator_update ON public.beneficiary_impact_stories;
CREATE POLICY beneficiary_impact_stories_moderator_update ON public.beneficiary_impact_stories
  FOR UPDATE USING (public.is_moderator()) WITH CHECK (public.is_moderator());
