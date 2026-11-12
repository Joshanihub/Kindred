-- Destructive rollback for db/migrations/0015_family_sms_matching_hardening.sql.
-- Run only with explicit approval and after preserving encrypted relations and SMS deduplication data.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.family_connections) THEN
    RAISE EXCEPTION 'Decrypt and preserve family relations before rolling back their encryption columns.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.safety_checkins WHERE provider_message_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Preserve provider message IDs before rolling back SMS deduplication.';
  END IF;
END
$$;
DROP POLICY IF EXISTS supply_matches_system_insert ON public.supply_matches;
DROP POLICY IF EXISTS supply_matches_system_read ON public.supply_matches;
DROP INDEX IF EXISTS public.idx_safety_checkins_provider_message_id;
ALTER TABLE public.safety_checkins DROP COLUMN IF EXISTS provider_message_id;
ALTER TABLE public.family_connections
  DROP CONSTRAINT IF EXISTS family_connections_relation_encryption_check;
ALTER TABLE public.family_connections
  DROP COLUMN IF EXISTS encrypted_relation,
  DROP COLUMN IF EXISTS relation_hash,
  DROP COLUMN IF EXISTS relation_key_id;
