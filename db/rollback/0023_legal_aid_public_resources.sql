-- Destructive rollback: removes all public Legal Aid directory and resource data.
-- Run only with explicit approval and after preserving any records that must be retained.
DROP POLICY IF EXISTS legal_resources_moderator_delete_draft ON public.legal_resources;
DROP POLICY IF EXISTS legal_resources_moderator_publish ON public.legal_resources;
DROP POLICY IF EXISTS legal_resources_moderator_manage ON public.legal_resources;
DROP POLICY IF EXISTS legal_resources_published_read ON public.legal_resources;
DROP POLICY IF EXISTS legal_professionals_moderator_delete_draft ON public.legal_professionals;
DROP POLICY IF EXISTS legal_professionals_moderator_verify ON public.legal_professionals;
DROP POLICY IF EXISTS legal_professionals_moderator_manage ON public.legal_professionals;
DROP POLICY IF EXISTS legal_professionals_verified_read ON public.legal_professionals;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_preview_app') THEN
    EXECUTE 'REVOKE ALL ON public.legal_professionals, public.legal_resources FROM accord_preview_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_local_dev') THEN
    EXECUTE 'REVOKE ALL ON public.legal_professionals, public.legal_resources FROM accord_local_dev';
  END IF;
END
$$;

DROP TABLE IF EXISTS public.legal_resources;
DROP TABLE IF EXISTS public.legal_professionals;