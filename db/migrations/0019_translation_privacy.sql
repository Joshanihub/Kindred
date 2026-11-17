CREATE TABLE IF NOT EXISTS public.volunteer_translators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  languages text[] NOT NULL,
  expertise_areas text[] NOT NULL DEFAULT ARRAY[]::text[],
  verified boolean NOT NULL DEFAULT false,
  completed_translations integer NOT NULL DEFAULT 0 CHECK (completed_translations >= 0),
  rating double precision CHECK (rating IS NULL OR rating BETWEEN 0 AND 5),
  availability_status text NOT NULL DEFAULT 'available'
    CHECK (availability_status IN ('available', 'unavailable')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.translation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (length(trim(document_type)) BETWEEN 2 AND 120),
  source_language text NOT NULL CHECK (length(trim(source_language)) BETWEEN 2 AND 20),
  target_language text NOT NULL CHECK (length(trim(target_language)) BETWEEN 2 AND 20),
  document_payload text NOT NULL,
  document_payload_hash char(64) NOT NULL CHECK (document_payload_hash ~ '^[0-9a-f]{64}$'),
  encryption_key_id text NOT NULL CHECK (length(encryption_key_id) BETWEEN 1 AND 80),
  is_urgent boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  assigned_translator_user_id uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CHECK (
    (status IN ('pending', 'cancelled') AND assigned_translator_user_id IS NULL)
    OR (status IN ('in_progress', 'completed') AND assigned_translator_user_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.translations_completed (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.translation_requests(id) ON DELETE CASCADE,
  translator_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  translated_payload text NOT NULL,
  translated_payload_hash char(64) NOT NULL CHECK (translated_payload_hash ~ '^[0-9a-f]{64}$'),
  encryption_key_id text NOT NULL CHECK (length(encryption_key_id) BETWEEN 1 AND 80),
  completed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_translation_requests_queue
  ON public.translation_requests(status, is_urgent DESC, created_at);
CREATE INDEX IF NOT EXISTS idx_translation_requests_owner
  ON public.translation_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_translation_requests_assignee
  ON public.translation_requests(assigned_translator_user_id, status);
CREATE INDEX IF NOT EXISTS idx_translators_verified_available
  ON public.volunteer_translators(verified, availability_status);

ALTER TABLE public.volunteer_translators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_translators FORCE ROW LEVEL SECURITY;
ALTER TABLE public.translation_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.translation_requests FORCE ROW LEVEL SECURITY;
ALTER TABLE public.translations_completed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.translations_completed FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS translation_translators_read ON public.volunteer_translators;
CREATE POLICY translation_translators_read ON public.volunteer_translators
  FOR SELECT USING (
    user_id = public.current_user_id()
    OR (verified AND availability_status = 'available')
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS translation_translators_insert ON public.volunteer_translators;
CREATE POLICY translation_translators_insert ON public.volunteer_translators
  FOR INSERT WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS translation_translators_update ON public.volunteer_translators;
CREATE POLICY translation_translators_update ON public.volunteer_translators
  FOR UPDATE USING (user_id = public.current_user_id() OR public.is_moderator())
  WITH CHECK (user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS translation_requests_read ON public.translation_requests;
CREATE POLICY translation_requests_read ON public.translation_requests
  FOR SELECT USING (
    user_id = public.current_user_id()
    OR assigned_translator_user_id = public.current_user_id()
    OR public.is_moderator()
    OR (
      status = 'pending'
      AND EXISTS (
        SELECT 1 FROM public.volunteer_translators translator
        WHERE translator.user_id = public.current_user_id()
          AND translator.verified = true
          AND translator.availability_status = 'available'
      )
    )
  );
DROP POLICY IF EXISTS translation_requests_insert ON public.translation_requests;
CREATE POLICY translation_requests_insert ON public.translation_requests
  FOR INSERT WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS translation_requests_update ON public.translation_requests;
CREATE POLICY translation_requests_update ON public.translation_requests
  FOR UPDATE USING (
    user_id = public.current_user_id()
    OR assigned_translator_user_id = public.current_user_id()
    OR public.is_moderator()
    OR (
      status = 'pending'
      AND EXISTS (
        SELECT 1 FROM public.volunteer_translators translator
        WHERE translator.user_id = public.current_user_id()
          AND translator.verified = true
          AND translator.availability_status = 'available'
      )
    )
  )
  WITH CHECK (
    user_id = public.current_user_id()
    OR assigned_translator_user_id = public.current_user_id()
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS translation_requests_delete ON public.translation_requests;
CREATE POLICY translation_requests_delete ON public.translation_requests
  FOR DELETE USING (user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS translation_completed_read ON public.translations_completed;
CREATE POLICY translation_completed_read ON public.translations_completed
  FOR SELECT USING (
    translator_id = public.current_user_id()
    OR public.is_moderator()
    OR EXISTS (
      SELECT 1 FROM public.translation_requests request_row
      WHERE request_row.id = request_id
        AND request_row.user_id = public.current_user_id()
    )
  );
DROP POLICY IF EXISTS translation_completed_insert ON public.translations_completed;
CREATE POLICY translation_completed_insert ON public.translations_completed
  FOR INSERT WITH CHECK (
    translator_id = public.current_user_id()
    AND EXISTS (
      SELECT 1 FROM public.translation_requests request_row
      WHERE request_row.id = request_id
        AND request_row.assigned_translator_user_id = public.current_user_id()
        AND request_row.status = 'completed'
    )
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_preview_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.volunteer_translators, public.translation_requests, public.translations_completed TO accord_preview_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_local_dev') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.volunteer_translators, public.translation_requests, public.translations_completed TO accord_local_dev';
  END IF;
END
$$;
