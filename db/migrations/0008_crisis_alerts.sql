CREATE TABLE IF NOT EXISTS public.crisis_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  severity_level text NOT NULL CHECK (severity_level IN ('blue', 'yellow', 'red')),
  location_name text NOT NULL,
  latitude double precision,
  longitude double precision,
  radius_km double precision NOT NULL DEFAULT 50,
  crisis_type text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'archived')),
  verified_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  auto_detected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crisis_alerts_status_created_at
  ON public.crisis_alerts(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crisis_alerts_severity
  ON public.crisis_alerts(severity_level);

ALTER TABLE public.crisis_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS crisis_alerts_active_read ON public.crisis_alerts;
CREATE POLICY crisis_alerts_active_read ON public.crisis_alerts
  FOR SELECT USING (status = 'active' OR public.is_moderator());
DROP POLICY IF EXISTS crisis_alerts_moderator_manage ON public.crisis_alerts;
CREATE POLICY crisis_alerts_moderator_manage ON public.crisis_alerts
  FOR ALL USING (public.is_moderator())
  WITH CHECK (public.is_moderator());

CREATE TABLE IF NOT EXISTS public.user_crisis_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  crisis_id uuid REFERENCES public.crisis_alerts(id) ON DELETE CASCADE,
  region text,
  notification_preference text NOT NULL DEFAULT 'all'
    CHECK (notification_preference IN ('all', 'urgent_only', 'none')),
  distance_preference integer NOT NULL DEFAULT 100
    CHECK (distance_preference BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT crisis_subscription_target CHECK (crisis_id IS NOT NULL OR region IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_crisis_subscription_user_crisis
  ON public.user_crisis_subscriptions(user_id, crisis_id)
  WHERE crisis_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_crisis_subscription_user_region
  ON public.user_crisis_subscriptions(user_id, lower(region))
  WHERE crisis_id IS NULL AND region IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_crisis_subscriptions_user
  ON public.user_crisis_subscriptions(user_id);

ALTER TABLE public.user_crisis_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS crisis_subscriptions_owner_manage ON public.user_crisis_subscriptions;
CREATE POLICY crisis_subscriptions_owner_manage ON public.user_crisis_subscriptions
  FOR ALL USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());
