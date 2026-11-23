CREATE TABLE IF NOT EXISTS public.legal_professionals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_name text NOT NULL CHECK (length(trim(public_name)) BETWEEN 2 AND 120),
  specialization text NOT NULL CHECK (length(trim(specialization)) BETWEEN 2 AND 120),
  country_of_practice text NOT NULL CHECK (length(trim(country_of_practice)) BETWEEN 2 AND 120),
  languages_spoken text[] NOT NULL DEFAULT ARRAY[]::text[]
    CHECK (cardinality(languages_spoken) <= 20),
  provides_pro_bono boolean NOT NULL DEFAULT false,
  public_contact_url text
    CHECK (public_contact_url IS NULL OR public_contact_url ~* '^https?://'),
  public_consent_at timestamptz NOT NULL,
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  verified boolean NOT NULL DEFAULT false,
  verified_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT verified OR (verified_by IS NOT NULL AND verified_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.legal_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type text NOT NULL
    CHECK (resource_type IN ('guide', 'template', 'article', 'law_summary')),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 3 AND 180),
  summary text CHECK (summary IS NULL OR length(summary) <= 500),
  content text NOT NULL CHECK (length(trim(content)) BETWEEN 10 AND 30000),
  source_name text NOT NULL CHECK (length(trim(source_name)) BETWEEN 2 AND 160),
  source_url text NOT NULL CHECK (source_url ~* '^https?://'),
  related_case_types text[] NOT NULL DEFAULT ARRAY[]::text[]
    CHECK (cardinality(related_case_types) <= 30),
  country_relevant text,
  languages_available text[] NOT NULL DEFAULT ARRAY['en']::text[]
    CHECK (cardinality(languages_available) BETWEEN 1 AND 20),
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  published boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT published OR (approved_by IS NOT NULL AND published_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_legal_professionals_public_directory
  ON public.legal_professionals(country_of_practice, specialization)
  WHERE verified = true;
CREATE INDEX IF NOT EXISTS idx_legal_resources_publication
  ON public.legal_resources(country_relevant, resource_type, published_at DESC)
  WHERE published = true;

ALTER TABLE public.legal_professionals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_resources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS legal_professionals_verified_read ON public.legal_professionals;
CREATE POLICY legal_professionals_verified_read ON public.legal_professionals
  FOR SELECT USING (verified = true OR public.is_moderator());
DROP POLICY IF EXISTS legal_professionals_moderator_manage ON public.legal_professionals;
CREATE POLICY legal_professionals_moderator_manage ON public.legal_professionals
  FOR INSERT WITH CHECK (
    public.is_moderator()
    AND created_by = public.current_user_id()
    AND verified = false
    AND verified_by IS NULL
    AND verified_at IS NULL
  );
DROP POLICY IF EXISTS legal_professionals_moderator_verify ON public.legal_professionals;
CREATE POLICY legal_professionals_moderator_verify ON public.legal_professionals
  FOR UPDATE
  USING (public.is_moderator() AND verified = false)
  WITH CHECK (
    public.is_moderator()
    AND (
      verified = false
      OR (
        verified = true
        AND verified_by = public.current_user_id()
        AND created_by IS DISTINCT FROM public.current_user_id()
      )
    )
  );
DROP POLICY IF EXISTS legal_professionals_moderator_delete_draft ON public.legal_professionals;
CREATE POLICY legal_professionals_moderator_delete_draft ON public.legal_professionals
  FOR DELETE USING (public.is_moderator() AND verified = false);

DROP POLICY IF EXISTS legal_resources_published_read ON public.legal_resources;
CREATE POLICY legal_resources_published_read ON public.legal_resources
  FOR SELECT USING (published = true OR public.is_moderator());
DROP POLICY IF EXISTS legal_resources_moderator_manage ON public.legal_resources;
CREATE POLICY legal_resources_moderator_manage ON public.legal_resources
  FOR INSERT WITH CHECK (
    public.is_moderator()
    AND created_by = public.current_user_id()
    AND published = false
    AND approved_by IS NULL
    AND published_at IS NULL
  );
DROP POLICY IF EXISTS legal_resources_moderator_publish ON public.legal_resources;
CREATE POLICY legal_resources_moderator_publish ON public.legal_resources
  FOR UPDATE
  USING (public.is_moderator() AND published = false)
  WITH CHECK (
    public.is_moderator()
    AND (
      published = false
      OR (
        published = true
        AND approved_by = public.current_user_id()
        AND created_by IS DISTINCT FROM public.current_user_id()
      )
    )
  );
DROP POLICY IF EXISTS legal_resources_moderator_delete_draft ON public.legal_resources;
CREATE POLICY legal_resources_moderator_delete_draft ON public.legal_resources
  FOR DELETE USING (public.is_moderator() AND published = false);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_preview_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.legal_professionals, public.legal_resources TO accord_preview_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_local_dev') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.legal_professionals, public.legal_resources TO accord_local_dev';
  END IF;
END
$$;