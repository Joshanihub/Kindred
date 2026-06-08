-- Idempotency keys table for preventing duplicate POSTs
CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint text UNIQUE NOT NULL,      -- SHA-256 of (userId + endpoint + key)
  idempotency_key text NOT NULL,
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  response_status integer NOT NULL,
  response_body text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

-- Index for fast lookup
CREATE INDEX IF NOT EXISTS idempotency_keys_fingerprint_idx ON public.idempotency_keys (fingerprint);

-- Auto-delete records older than 24 hours (TTL cleanup)
CREATE INDEX IF NOT EXISTS idempotency_keys_created_at_idx ON public.idempotency_keys (created_at);

-- RLS: Users can only see their own idempotency records
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can only manage their own idempotency keys" ON public.idempotency_keys
  FOR ALL TO authenticated
  USING (user_id = auth.uid());

-- Schedule cleanup of expired keys (requires pg_cron extension)
-- SELECT cron.schedule('cleanup-idempotency-keys', '0 * * * *',
--   'DELETE FROM public.idempotency_keys WHERE created_at < now() - interval ''24 hours''');
