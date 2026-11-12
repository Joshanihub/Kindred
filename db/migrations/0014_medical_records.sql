CREATE TABLE IF NOT EXISTS public.medical_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  encrypted_payload text NOT NULL,
  encrypted_payload_hash char(64) NOT NULL CHECK (encrypted_payload_hash ~ '^[0-9a-f]{64}$'),
  encryption_key_id text NOT NULL CHECK (length(encryption_key_id) BETWEEN 1 AND 80),
  record_encrypted boolean NOT NULL DEFAULT true CHECK (record_encrypted),
  last_updated timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medical_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES public.medical_records(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  access_level text NOT NULL CHECK (access_level IN ('view_only', 'view_edit', 'full')),
  expires_at timestamptz,
  granted_at timestamptz NOT NULL DEFAULT now(),
  access_count integer NOT NULL DEFAULT 0 CHECK (access_count >= 0),
  last_accessed timestamptz,
  UNIQUE (record_id, doctor_id)
);

CREATE TABLE IF NOT EXISTS public.medical_history_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES public.medical_records(id) ON DELETE CASCADE,
  event_type text NOT NULL DEFAULT 'encrypted',
  encrypted_payload text NOT NULL,
  encrypted_payload_hash char(64) NOT NULL CHECK (encrypted_payload_hash ~ '^[0-9a-f]{64}$'),
  encryption_key_id text NOT NULL CHECK (length(encryption_key_id) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medical_records_user
  ON public.medical_records(user_id);
CREATE INDEX IF NOT EXISTS idx_medical_history_record_created
  ON public.medical_history_events(record_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_medical_grants_doctor_expiry
  ON public.medical_access_grants(doctor_id, expires_at);

CREATE OR REPLACE FUNCTION public.has_medical_access(target_record_id uuid, require_edit boolean DEFAULT false)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.medical_access_grants grant_row
    WHERE grant_row.record_id = target_record_id
      AND grant_row.doctor_id = public.current_user_id()
      AND (grant_row.expires_at IS NULL OR grant_row.expires_at > now())
      AND (
        NOT require_edit
        OR grant_row.access_level IN ('view_edit', 'full')
      )
  )
$$;

REVOKE ALL ON FUNCTION public.has_medical_access(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_medical_access(uuid, boolean) TO PUBLIC;

CREATE OR REPLACE FUNCTION public.record_medical_access(target_record_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  UPDATE public.medical_access_grants
  SET access_count = access_count + 1, last_accessed = now()
  WHERE record_id = target_record_id
    AND doctor_id = public.current_user_id()
    AND (expires_at IS NULL OR expires_at > now())
$$;

REVOKE ALL ON FUNCTION public.record_medical_access(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_medical_access(uuid) TO PUBLIC;

ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_history_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS medical_records_owner_or_granted_read ON public.medical_records;
CREATE POLICY medical_records_owner_or_granted_read ON public.medical_records
  FOR SELECT USING (
    user_id = public.current_user_id()
    OR public.has_medical_access(id)
  );
DROP POLICY IF EXISTS medical_records_owner_insert ON public.medical_records;
CREATE POLICY medical_records_owner_insert ON public.medical_records
  FOR INSERT WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS medical_records_owner_update ON public.medical_records;
CREATE POLICY medical_records_owner_update ON public.medical_records
  FOR UPDATE USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS medical_records_owner_delete ON public.medical_records;
CREATE POLICY medical_records_owner_delete ON public.medical_records
  FOR DELETE USING (user_id = public.current_user_id());

DROP POLICY IF EXISTS medical_access_owner_or_doctor_read ON public.medical_access_grants;
CREATE POLICY medical_access_owner_or_doctor_read ON public.medical_access_grants
  FOR SELECT USING (
    doctor_id = public.current_user_id()
    OR EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
  );
DROP POLICY IF EXISTS medical_access_owner_insert ON public.medical_access_grants;
CREATE POLICY medical_access_owner_insert ON public.medical_access_grants
  FOR INSERT WITH CHECK (
    doctor_id <> public.current_user_id()
    AND
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
  );
DROP POLICY IF EXISTS medical_access_owner_update ON public.medical_access_grants;
CREATE POLICY medical_access_owner_update ON public.medical_access_grants
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
  );
DROP POLICY IF EXISTS medical_access_owner_delete ON public.medical_access_grants;
CREATE POLICY medical_access_owner_delete ON public.medical_access_grants
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
  );

DROP POLICY IF EXISTS medical_history_owner_or_granted_read ON public.medical_history_events;
CREATE POLICY medical_history_owner_or_granted_read ON public.medical_history_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
    OR public.has_medical_access(record_id)
  );
DROP POLICY IF EXISTS medical_history_owner_or_editor_insert ON public.medical_history_events;
CREATE POLICY medical_history_owner_or_editor_insert ON public.medical_history_events
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
    OR public.has_medical_access(record_id, true)
  );
DROP POLICY IF EXISTS medical_history_owner_or_editor_update ON public.medical_history_events;
CREATE POLICY medical_history_owner_or_editor_update ON public.medical_history_events
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
    OR public.has_medical_access(record_id, true)
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
    OR public.has_medical_access(record_id, true)
  );
DROP POLICY IF EXISTS medical_history_owner_delete ON public.medical_history_events;
CREATE POLICY medical_history_owner_delete ON public.medical_history_events
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.medical_records record_row
      WHERE record_row.id = record_id AND record_row.user_id = public.current_user_id()
    )
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_preview_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.medical_records, public.medical_access_grants, public.medical_history_events TO accord_preview_app';
    EXECUTE 'GRANT DELETE ON public.idempotency_keys TO accord_preview_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_local_dev') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.medical_records, public.medical_access_grants, public.medical_history_events TO accord_local_dev';
    EXECUTE 'GRANT DELETE ON public.idempotency_keys TO accord_local_dev';
  END IF;
END
$$;
