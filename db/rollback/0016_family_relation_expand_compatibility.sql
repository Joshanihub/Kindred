-- Restore the strict family relationship encryption constraint only after
-- every legacy plaintext relation has been migrated.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.family_connections
    WHERE encrypted_relation IS NULL
       OR relation_hash IS NULL
       OR relation_key_id IS NULL
  ) THEN
    RAISE EXCEPTION 'Encrypt and preserve legacy family relations before restoring the strict constraint.';
  END IF;
END
$$;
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
