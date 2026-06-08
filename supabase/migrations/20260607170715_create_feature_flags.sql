-- Create feature_flags table
CREATE TABLE IF NOT EXISTS public.feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  is_enabled boolean DEFAULT false,
  rollout_percentage integer DEFAULT 0 CHECK (rollout_percentage >= 0 AND rollout_percentage <= 100),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

-- Admins can manage flags
CREATE POLICY "Admins can manage feature flags" ON public.feature_flags
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid() AND users.role = 'admin'
    )
  );

-- Everyone can read feature flags
CREATE POLICY "Everyone can read feature flags" ON public.feature_flags
  FOR SELECT TO authenticated, anon
  USING (true);

-- Insert initial flags
INSERT INTO public.feature_flags (name, description, is_enabled, rollout_percentage) VALUES
  ('tier_3_ai_matching', 'Advanced AI Supply/Demand Matching', false, 0),
  ('tier_4_blockchain', 'Blockchain Donations Transparency', false, 0),
  ('tier_5_sms_ussd', 'SMS & USSD Interfaces', false, 0),
  ('tier_6_ngo_ingestion', 'NGO Data Ingestion feeds', false, 0),
  ('tier_7_biometrics', 'Biometric Enrollment & Verification', false, 0),
  ('tier_8_emergency_mode', 'Emergency Admin Mode & Overrides', false, 0)
ON CONFLICT (name) DO NOTHING;
