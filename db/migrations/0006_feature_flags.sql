CREATE TABLE IF NOT EXISTS public.feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  is_enabled boolean NOT NULL DEFAULT false,
  rollout_percentage integer NOT NULL DEFAULT 0
    CHECK (rollout_percentage >= 0 AND rollout_percentage <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.feature_flags (name, description, is_enabled, rollout_percentage)
VALUES
  ('tier_3_ai_matching', 'Advanced AI Supply/Demand Matching', false, 0),
  ('tier_4_blockchain', 'Blockchain Donations Transparency', false, 0),
  ('tier_5_sms_ussd', 'SMS & USSD Interfaces', false, 0),
  ('tier_6_ngo_ingestion', 'NGO Data Ingestion feeds', false, 0),
  ('tier_7_biometrics', 'Biometric Enrollment & Verification', false, 0),
  ('tier_8_emergency_mode', 'Emergency Admin Mode & Overrides', false, 0)
ON CONFLICT (name) DO NOTHING;

ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS feature_flags_public_read ON public.feature_flags;
CREATE POLICY feature_flags_public_read ON public.feature_flags
  FOR SELECT USING (true);

DROP POLICY IF EXISTS feature_flags_admin_manage ON public.feature_flags;
CREATE POLICY feature_flags_admin_manage ON public.feature_flags
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());
