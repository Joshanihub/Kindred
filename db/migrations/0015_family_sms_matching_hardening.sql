ALTER TABLE public.family_connections
  ADD COLUMN IF NOT EXISTS encrypted_relation text,
  ADD COLUMN IF NOT EXISTS relation_hash char(64),
  ADD COLUMN IF NOT EXISTS relation_key_id text;

ALTER TABLE public.family_connections
  DROP CONSTRAINT IF EXISTS family_connections_relation_encryption_check;
ALTER TABLE public.family_connections
  ALTER COLUMN encrypted_relation SET NOT NULL,
  ALTER COLUMN relation_hash SET NOT NULL,
  ALTER COLUMN relation_key_id SET NOT NULL;
ALTER TABLE public.family_connections
  ADD CONSTRAINT family_connections_relation_encryption_check
  CHECK (
    relation = 'encrypted'
    AND relation_hash ~ '^[0-9a-f]{64}$'
    AND length(relation_key_id) BETWEEN 1 AND 80
  );

ALTER TABLE public.safety_checkins
  ADD COLUMN IF NOT EXISTS provider_message_id text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_safety_checkins_provider_message_id
  ON public.safety_checkins(provider_message_id)
  WHERE provider_message_id IS NOT NULL;

DROP POLICY IF EXISTS supply_matches_system_read ON public.supply_matches;
CREATE POLICY supply_matches_system_read ON public.supply_matches
  FOR SELECT USING (public.current_user_id() IS NULL);
DROP POLICY IF EXISTS supply_matches_system_insert ON public.supply_matches;
CREATE POLICY supply_matches_system_insert ON public.supply_matches
  FOR INSERT WITH CHECK (
    matched_by IS NULL
    AND public.current_user_id() IS NULL
  );
