ALTER TABLE public.family_connections
  DROP CONSTRAINT IF EXISTS family_connections_relation_encryption_check;
ALTER TABLE public.family_connections
  ALTER COLUMN encrypted_relation DROP NOT NULL,
  ALTER COLUMN relation_hash DROP NOT NULL,
  ALTER COLUMN relation_key_id DROP NOT NULL;
ALTER TABLE public.family_connections
  ADD CONSTRAINT family_connections_relation_encryption_check
  CHECK (
    (
      encrypted_relation IS NULL
      AND relation_hash IS NULL
      AND relation_key_id IS NULL
    )
    OR (
      relation = 'encrypted'
      AND encrypted_relation IS NOT NULL
      AND relation_hash IS NOT NULL
      AND relation_hash ~ '^[0-9a-f]{64}$'
      AND relation_key_id IS NOT NULL
      AND length(relation_key_id) BETWEEN 1 AND 80
    )
  );
