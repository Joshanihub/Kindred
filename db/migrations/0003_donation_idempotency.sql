CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 1 AND 255),
  request_hash text NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  response_status integer,
  response_body jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, endpoint, idempotency_key),
  CHECK (
    (response_status IS NULL AND response_body IS NULL)
    OR (response_status IS NOT NULL AND response_body IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idempotency_keys_created_at_idx
  ON public.idempotency_keys (created_at);

ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS idempotency_keys_owner_manage ON public.idempotency_keys;
CREATE POLICY idempotency_keys_owner_manage ON public.idempotency_keys
  FOR ALL
  USING (user_id = public.current_user_id())
  WITH CHECK (user_id = public.current_user_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.idempotency_keys TO accord_local_dev;

ALTER TABLE public.donations
  ADD COLUMN IF NOT EXISTS requester_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL;

UPDATE public.donations
SET requester_user_id = user_id
WHERE requester_user_id IS NULL AND user_id IS NOT NULL;

DROP POLICY IF EXISTS donations_owner_read ON public.donations;
CREATE POLICY donations_owner_read ON public.donations
  FOR SELECT
  USING (
    user_id = public.current_user_id()
    OR requester_user_id = public.current_user_id()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS donations_owner_insert ON public.donations;
CREATE POLICY donations_owner_insert ON public.donations
  FOR INSERT
  WITH CHECK (
    requester_user_id = public.current_user_id()
    AND (
      user_id = public.current_user_id()
      OR (user_id IS NULL AND anonymous)
    )
  );
