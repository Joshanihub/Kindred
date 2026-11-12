CREATE TABLE IF NOT EXISTS public.supply_chain_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id uuid REFERENCES public.campaigns(id) ON DELETE SET NULL,
  from_entity text NOT NULL CHECK (length(trim(from_entity)) BETWEEN 2 AND 160),
  from_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  to_entity text NOT NULL CHECK (length(trim(to_entity)) BETWEEN 2 AND 160),
  to_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  to_location text,
  supply_type text NOT NULL CHECK (length(trim(supply_type)) BETWEEN 2 AND 80),
  quantity numeric(12, 2) NOT NULL CHECK (quantity > 0),
  timestamp timestamptz NOT NULL DEFAULT now(),
  gps_verification jsonb,
  blockchain_hash text,
  verification_photo_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supply_chain_donation_timestamp
  ON public.supply_chain_transactions(donation_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_supply_chain_from_user_timestamp
  ON public.supply_chain_transactions(from_user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_supply_chain_to_user_timestamp
  ON public.supply_chain_transactions(to_user_id, timestamp DESC);

ALTER TABLE public.supply_chain_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS supply_chain_participant_read ON public.supply_chain_transactions;
CREATE POLICY supply_chain_participant_read ON public.supply_chain_transactions
  FOR SELECT USING (
    public.is_moderator()
    OR from_user_id = public.current_user_id()
    OR to_user_id = public.current_user_id()
  );

DROP POLICY IF EXISTS supply_chain_moderator_insert ON public.supply_chain_transactions;
CREATE POLICY supply_chain_moderator_insert ON public.supply_chain_transactions
  FOR INSERT WITH CHECK (public.is_moderator());

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_preview_app') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.supply_chain_transactions TO accord_preview_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accord_local_dev') THEN
    EXECUTE 'GRANT SELECT, INSERT ON public.supply_chain_transactions TO accord_local_dev';
  END IF;
END
$$;
