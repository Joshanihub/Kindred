CREATE TABLE IF NOT EXISTS public.missing_persons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reported_by_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  encrypted_personal_data text NOT NULL,
  personal_data_hash char(64) NOT NULL,
  status text NOT NULL DEFAULT 'missing'
    CHECK (status IN ('missing', 'found', 'reunited', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.family_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  family_member_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  relation text NOT NULL CHECK (length(trim(relation)) BETWEEN 1 AND 80),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'blocked')),
  is_safe boolean,
  last_contact timestamptz,
  notes_encrypted text,
  notes_hash char(64),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, family_member_id),
  CHECK (user_id <> family_member_id)
);

CREATE TABLE IF NOT EXISTS public.safety_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  crisis_id uuid REFERENCES public.crisis_alerts(id) ON DELETE SET NULL,
  status text NOT NULL CHECK (status IN ('safe', 'needs_help', 'message')),
  encrypted_details text NOT NULL,
  details_hash char(64) NOT NULL,
  sent_via text NOT NULL DEFAULT 'web' CHECK (sent_via IN ('web', 'sms', 'ussd')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_missing_persons_status_created
  ON public.missing_persons(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_missing_persons_reporter
  ON public.missing_persons(reported_by_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_family_connections_user_created
  ON public.family_connections(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_family_connections_member
  ON public.family_connections(family_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_safety_checkins_user_created
  ON public.safety_checkins(user_id, created_at DESC);

ALTER TABLE public.missing_persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_checkins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS missing_persons_public_or_owner_read ON public.missing_persons;
CREATE POLICY missing_persons_public_or_owner_read ON public.missing_persons
  FOR SELECT USING (
    status = 'missing'
    OR reported_by_user_id = public.current_user_id()
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS missing_persons_owner_insert ON public.missing_persons;
CREATE POLICY missing_persons_owner_insert ON public.missing_persons
  FOR INSERT WITH CHECK (reported_by_user_id = public.current_user_id());
DROP POLICY IF EXISTS missing_persons_owner_update ON public.missing_persons;
CREATE POLICY missing_persons_owner_update ON public.missing_persons
  FOR UPDATE USING (reported_by_user_id = public.current_user_id() OR public.is_moderator())
  WITH CHECK (reported_by_user_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS missing_persons_owner_delete ON public.missing_persons;
CREATE POLICY missing_persons_owner_delete ON public.missing_persons
  FOR DELETE USING (reported_by_user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS family_connections_participant_read ON public.family_connections;
CREATE POLICY family_connections_participant_read ON public.family_connections
  FOR SELECT USING (
    user_id = public.current_user_id()
    OR family_member_id = public.current_user_id()
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS family_connections_owner_insert ON public.family_connections;
CREATE POLICY family_connections_owner_insert ON public.family_connections
  FOR INSERT WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS family_connections_owner_update ON public.family_connections;
CREATE POLICY family_connections_owner_update ON public.family_connections
  FOR UPDATE USING (user_id = public.current_user_id() OR family_member_id = public.current_user_id() OR public.is_moderator())
  WITH CHECK (user_id = public.current_user_id() OR family_member_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS family_connections_owner_delete ON public.family_connections;
CREATE POLICY family_connections_owner_delete ON public.family_connections
  FOR DELETE USING (user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS safety_checkins_owner_read ON public.safety_checkins;
CREATE POLICY safety_checkins_owner_read ON public.safety_checkins
  FOR SELECT USING (user_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS safety_checkins_owner_insert ON public.safety_checkins;
CREATE POLICY safety_checkins_owner_insert ON public.safety_checkins
  FOR INSERT WITH CHECK (user_id = public.current_user_id());