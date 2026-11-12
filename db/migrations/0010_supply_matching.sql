CREATE TABLE IF NOT EXISTS public.supply_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crisis_id uuid REFERENCES public.crisis_alerts(id) ON DELETE SET NULL,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  supply_type text NOT NULL CHECK (length(trim(supply_type)) BETWEEN 2 AND 80),
  quantity numeric(12, 2) NOT NULL CHECK (quantity > 0),
  unit text NOT NULL CHECK (length(trim(unit)) BETWEEN 1 AND 40),
  urgency_level text NOT NULL DEFAULT 'medium'
    CHECK (urgency_level IN ('low', 'medium', 'high', 'critical')),
  location_name text NOT NULL,
  latitude double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude BETWEEN -180 AND 180),
  description text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'matched', 'completed', 'fulfilled', 'cancelled')),
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.supply_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crisis_id uuid REFERENCES public.crisis_alerts(id) ON DELETE SET NULL,
  supplier_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  supply_type text NOT NULL CHECK (length(trim(supply_type)) BETWEEN 2 AND 80),
  quantity numeric(12, 2) NOT NULL CHECK (quantity > 0),
  unit text NOT NULL CHECK (length(trim(unit)) BETWEEN 1 AND 40),
  location_name text NOT NULL,
  latitude double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude BETWEEN -180 AND 180),
  expiration_date timestamptz,
  description text,
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'matched', 'delivered', 'expired', 'completed', 'cancelled')),
  created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.supply_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.supply_requests(id) ON DELETE CASCADE,
  offer_id uuid NOT NULL REFERENCES public.supply_offers(id) ON DELETE CASCADE,
  quantity_matched numeric(12, 2) NOT NULL CHECK (quantity_matched > 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'in_transit', 'delivered', 'cancelled')),
  matched_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  matched_by uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_supply_requests_status_created
  ON public.supply_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_supply_requests_owner
  ON public.supply_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_supply_offers_status_created
  ON public.supply_offers(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_supply_offers_owner
  ON public.supply_offers(supplier_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_supply_matches_request
  ON public.supply_matches(request_id, matched_at DESC);
CREATE INDEX IF NOT EXISTS idx_supply_matches_offer
  ON public.supply_matches(offer_id, matched_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_supply_matches_active_pair
  ON public.supply_matches(request_id, offer_id)
  WHERE status IN ('pending', 'confirmed', 'in_transit', 'delivered');

ALTER TABLE public.supply_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supply_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supply_matches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS supply_requests_public_read ON public.supply_requests;
CREATE POLICY supply_requests_public_read ON public.supply_requests
  FOR SELECT USING (true);
DROP POLICY IF EXISTS supply_requests_owner_insert ON public.supply_requests;
CREATE POLICY supply_requests_owner_insert ON public.supply_requests
  FOR INSERT WITH CHECK (user_id = public.current_user_id());
DROP POLICY IF EXISTS supply_requests_owner_update ON public.supply_requests;
CREATE POLICY supply_requests_owner_update ON public.supply_requests
  FOR UPDATE USING (user_id = public.current_user_id() OR public.is_moderator())
  WITH CHECK (user_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS supply_requests_owner_delete ON public.supply_requests;
CREATE POLICY supply_requests_owner_delete ON public.supply_requests
  FOR DELETE USING (user_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS supply_offers_public_read ON public.supply_offers;
CREATE POLICY supply_offers_public_read ON public.supply_offers
  FOR SELECT USING (true);
DROP POLICY IF EXISTS supply_offers_owner_insert ON public.supply_offers;
CREATE POLICY supply_offers_owner_insert ON public.supply_offers
  FOR INSERT WITH CHECK (supplier_id = public.current_user_id());
DROP POLICY IF EXISTS supply_offers_owner_update ON public.supply_offers;
CREATE POLICY supply_offers_owner_update ON public.supply_offers
  FOR UPDATE USING (supplier_id = public.current_user_id() OR public.is_moderator())
  WITH CHECK (supplier_id = public.current_user_id() OR public.is_moderator());
DROP POLICY IF EXISTS supply_offers_owner_delete ON public.supply_offers;
CREATE POLICY supply_offers_owner_delete ON public.supply_offers
  FOR DELETE USING (supplier_id = public.current_user_id() OR public.is_moderator());

DROP POLICY IF EXISTS supply_matches_participant_read ON public.supply_matches;
CREATE POLICY supply_matches_participant_read ON public.supply_matches
  FOR SELECT USING (
    public.is_moderator()
    OR matched_by = public.current_user_id()
    OR EXISTS (
      SELECT 1 FROM public.supply_requests r
      WHERE r.id = request_id AND r.user_id = public.current_user_id()
    )
    OR EXISTS (
      SELECT 1 FROM public.supply_offers o
      WHERE o.id = offer_id AND o.supplier_id = public.current_user_id()
    )
  );
DROP POLICY IF EXISTS supply_matches_participant_insert ON public.supply_matches;
CREATE POLICY supply_matches_participant_insert ON public.supply_matches
  FOR INSERT WITH CHECK (
    matched_by = public.current_user_id()
    AND (
      public.is_moderator()
      OR EXISTS (
        SELECT 1 FROM public.supply_requests r
        WHERE r.id = request_id AND r.user_id = public.current_user_id()
      )
      OR EXISTS (
        SELECT 1 FROM public.supply_offers o
        WHERE o.id = offer_id AND o.supplier_id = public.current_user_id()
      )
    )
  );