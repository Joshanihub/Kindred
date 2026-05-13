-- ACCORD: Complete Database Schema for All 18 Features
-- This file contains all tables needed for crisis alerts, supply matching, verification,
-- family reunification, offline support, translations, skills, livelihood, news, safe routes,
-- medical records, mental health, legal aid, supply chain, and organizational features.

-- ============================================================================
-- TIER 1: CRITICAL CRISIS RESPONSE
-- ============================================================================

-- Crisis Alerts System
CREATE TABLE IF NOT EXISTS crisis_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity_level TEXT CHECK (severity_level IN ('blue', 'yellow', 'red')),
  location_name TEXT NOT NULL,
  latitude FLOAT NOT NULL,
  longitude FLOAT NOT NULL,
  radius_km FLOAT DEFAULT 50,
  crisis_type TEXT NOT NULL,
  status TEXT CHECK (status IN ('active', 'resolved', 'archived')),
  verified_by UUID,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS user_crisis_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  crisis_id UUID REFERENCES crisis_alerts(id) ON DELETE CASCADE,
  notification_preference TEXT DEFAULT 'all', -- all, urgent_only, none
  distance_preference INT DEFAULT 100, -- km
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, crisis_id)
);

CREATE TABLE IF NOT EXISTS crisis_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  crisis_id UUID REFERENCES crisis_alerts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read BOOLEAN DEFAULT FALSE,
  sent_at TIMESTAMP DEFAULT NOW(),
  read_at TIMESTAMP
);

-- Supply/Demand Matching
CREATE TABLE IF NOT EXISTS supply_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  crisis_id UUID REFERENCES crisis_alerts(id),
  user_id UUID REFERENCES auth.users(id),
  supply_type TEXT NOT NULL, -- medicine, food, water, shelter, clothing, etc
  quantity INT,
  unit TEXT, -- kg, liters, pieces
  urgency_level TEXT CHECK (urgency_level IN ('low', 'medium', 'high', 'critical')),
  location_name TEXT NOT NULL,
  latitude FLOAT NOT NULL,
  longitude FLOAT NOT NULL,
  description TEXT,
  status TEXT CHECK (status IN ('open', 'matched', 'fulfilled', 'cancelled')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS supply_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID REFERENCES auth.users(id),
  supply_type TEXT NOT NULL,
  quantity INT,
  unit TEXT,
  location_name TEXT NOT NULL,
  latitude FLOAT NOT NULL,
  longitude FLOAT NOT NULL,
  expiration_date TIMESTAMP,
  description TEXT,
  status TEXT CHECK (status IN ('available', 'matched', 'delivered', 'expired')),
  created_at TIMESTAMP DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS supply_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES supply_requests(id),
  offer_id UUID REFERENCES supply_offers(id),
  quantity_matched INT,
  status TEXT CHECK (status IN ('pending', 'confirmed', 'in_transit', 'delivered', 'cancelled')),
  matched_at TIMESTAMP DEFAULT NOW(),
  delivered_at TIMESTAMP,
  matched_by UUID REFERENCES auth.users(id)
);

-- Helper Verification System
CREATE TABLE IF NOT EXISTS helper_verification (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  verification_type TEXT NOT NULL, -- background_check, identity, expertise, reference
  status TEXT CHECK (status IN ('pending', 'approved', 'rejected', 'expired')),
  verified_documents JSONB,
  verifier_id UUID REFERENCES auth.users(id),
  verified_at TIMESTAMP,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS helper_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_type TEXT NOT NULL, -- medical_professional, legal_expert, translator, organizer, verified_volunteer
  verified BOOLEAN DEFAULT FALSE,
  verified_at TIMESTAMP,
  issued_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Family Reunification
CREATE TABLE IF NOT EXISTS missing_persons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  age INT,
  gender TEXT,
  description TEXT,
  last_seen_location TEXT,
  last_seen_date TIMESTAMP,
  photo_url TEXT,
  reported_by_user_id UUID REFERENCES auth.users(id),
  status TEXT CHECK (status IN ('missing', 'found', 'reunited', 'closed')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS family_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  family_member_id UUID,
  relation TEXT, -- parent, child, sibling, spouse, etc
  is_safe BOOLEAN DEFAULT NULL,
  last_contact TIMESTAMP,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS safety_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  crisis_id UUID REFERENCES crisis_alerts(id),
  status TEXT CHECK (status IN ('safe', 'unsafe', 'need_help')),
  location TEXT,
  message TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- TIER 2: ESSENTIAL SUSTAINED RELIEF
-- ============================================================================

-- Offline Support Data
CREATE TABLE IF NOT EXISTS offline_sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL, -- create, update, delete
  entity_type TEXT NOT NULL, -- post, donation, request, etc
  entity_data JSONB,
  synced BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  synced_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS offline_maps_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  region_name TEXT NOT NULL,
  zoom_level INT,
  geojson_data JSONB NOT NULL,
  downloaded_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP
);

-- Document Translation Service
CREATE TABLE IF NOT EXISTS translation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  document_type TEXT NOT NULL, -- medical, legal, identification, form
  source_language TEXT NOT NULL,
  target_language TEXT NOT NULL,
  document_url TEXT,
  document_content TEXT,
  is_urgent BOOLEAN DEFAULT FALSE,
  status TEXT CHECK (status IN ('pending', 'assigned', 'completed', 'rejected')),
  created_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS volunteer_translators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  languages TEXT[] NOT NULL,
  expertise_areas TEXT[] DEFAULT ARRAY[]::TEXT[], -- medical, legal, refugee_law, general
  verified BOOLEAN DEFAULT FALSE,
  completed_translations INT DEFAULT 0,
  rating FLOAT,
  availability_status TEXT DEFAULT 'available',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS translations_completed (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES translation_requests(id),
  translator_id UUID REFERENCES auth.users(id),
  translated_content TEXT,
  quality_rating INT, -- 1-5 stars
  completed_at TIMESTAMP DEFAULT NOW()
);

-- Skills Marketplace
CREATE TABLE IF NOT EXISTS skill_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID REFERENCES auth.users(id),
  skill_category TEXT NOT NULL, -- medical, agriculture, tech, crafts, business, etc
  skill_name TEXT NOT NULL,
  description TEXT,
  language_codes TEXT[] DEFAULT ARRAY['en']::TEXT[],
  is_free BOOLEAN DEFAULT TRUE,
  level TEXT CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  status TEXT CHECK (status IN ('draft', 'published', 'active', 'archived')),
  max_participants INT,
  schedule_json JSONB, -- {day: 'monday', time: '14:00', duration_mins: 60}
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS skill_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID REFERENCES skill_classes(id),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  completion_status TEXT CHECK (completion_status IN ('enrolled', 'in_progress', 'completed', 'dropped')),
  completion_percentage INT DEFAULT 0,
  enrolled_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP,
  certificate_url TEXT
);

CREATE TABLE IF NOT EXISTS skill_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID REFERENCES skill_classes(id),
  resource_type TEXT NOT NULL, -- video, pdf, article, exercise, quiz
  title TEXT NOT NULL,
  content_url TEXT,
  language_code TEXT DEFAULT 'en',
  order_index INT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Livelihood Recovery
CREATE TABLE IF NOT EXISTS business_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  business_type TEXT NOT NULL,
  description TEXT,
  location TEXT,
  status TEXT CHECK (status IN ('planning', 'active', 'suspended', 'closed')),
  estimated_beneficiaries INT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS microfinance_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES business_profiles(id),
  amount_requested FLOAT NOT NULL,
  currency TEXT DEFAULT 'USD',
  purpose TEXT NOT NULL,
  loan_term_months INT,
  status TEXT CHECK (status IN ('draft', 'submitted', 'approved', 'disbursed', 'repaid', 'defaulted')),
  approved_amount FLOAT,
  approval_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS equipment_lending_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id UUID REFERENCES aid_centers(id),
  equipment_type TEXT NOT NULL, -- tool, machine, vehicle, etc
  item_name TEXT NOT NULL,
  description TEXT,
  quantity_available INT,
  condition TEXT,
  borrow_duration_days INT DEFAULT 7,
  status TEXT CHECK (status IN ('available', 'borrowed', 'maintenance')),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS equipment_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id UUID REFERENCES equipment_lending_library(id),
  user_id UUID REFERENCES auth.users(id),
  borrowed_date TIMESTAMP DEFAULT NOW(),
  return_date TIMESTAMP,
  returned_date TIMESTAMP,
  condition_returned TEXT,
  approved_by UUID REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS business_mentors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  expertise_areas TEXT[] NOT NULL, -- farming, retail, manufacturing, tech, etc
  successful_businesses INT,
  willing_to_mentor BOOLEAN DEFAULT TRUE,
  mentees_count INT DEFAULT 0,
  availability_hours INT DEFAULT 5,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mentorship_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID REFERENCES auth.users(id),
  mentee_id UUID REFERENCES auth.users(id),
  business_id UUID REFERENCES business_profiles(id),
  status TEXT CHECK (status IN ('active', 'completed', 'paused')),
  created_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

-- ============================================================================
-- TIER 3: STRATEGIC LONG-TERM IMPACT
-- ============================================================================

-- Verified Local News Aggregation
CREATE TABLE IF NOT EXISTS news_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name TEXT NOT NULL,
  source_type TEXT NOT NULL, -- journalist, news_outlet, official_org, community
  country TEXT,
  language_codes TEXT[] DEFAULT ARRAY['en']::TEXT[],
  verified BOOLEAN DEFAULT FALSE,
  verified_by UUID REFERENCES auth.users(id),
  contact_email TEXT,
  website_url TEXT,
  credibility_score FLOAT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS news_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES news_sources(id),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  language_code TEXT DEFAULT 'en',
  crisis_id UUID REFERENCES crisis_alerts(id),
  article_url TEXT,
  published_date TIMESTAMP,
  verified_at TIMESTAMP,
  misinformation_flag BOOLEAN DEFAULT FALSE,
  flagged_reason TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS news_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID REFERENCES news_articles(id),
  target_language TEXT NOT NULL,
  translated_title TEXT,
  translated_content TEXT,
  translator_id UUID REFERENCES auth.users(id),
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Safe Routes & Checkpoints
CREATE TABLE IF NOT EXISTS checkpoint_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_name TEXT NOT NULL,
  latitude FLOAT NOT NULL,
  longitude FLOAT NOT NULL,
  checkpoint_type TEXT NOT NULL, -- military, police, militia, civilian, unknown
  safety_level TEXT CHECK (safety_level IN ('safe', 'caution', 'danger', 'unknown')),
  last_report_date TIMESTAMP,
  verified_by_count INT DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS danger_zone_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  latitude FLOAT NOT NULL,
  longitude FLOAT NOT NULL,
  radius_km FLOAT NOT NULL,
  danger_type TEXT NOT NULL, -- conflict, flooding, disease, crime, etc
  severity_level TEXT CHECK (severity_level IN ('moderate', 'high', 'extreme')),
  reported_by UUID REFERENCES auth.users(id),
  verified BOOLEAN DEFAULT FALSE,
  verified_by UUID REFERENCES auth.users(id),
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS safe_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  start_location TEXT NOT NULL,
  end_location TEXT NOT NULL,
  geojson_path JSONB NOT NULL,
  description TEXT,
  difficulty_level TEXT CHECK (difficulty_level IN ('easy', 'moderate', 'difficult')),
  estimated_hours FLOAT,
  safe_stops_count INT,
  verified BOOLEAN DEFAULT FALSE,
  verified_by UUID REFERENCES auth.users(id),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Encrypted Medical Records
CREATE TABLE IF NOT EXISTS medical_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  blood_type TEXT,
  allergies TEXT[] DEFAULT ARRAY[]::TEXT[],
  chronic_conditions TEXT[] DEFAULT ARRAY[]::TEXT[],
  medications TEXT[] DEFAULT ARRAY[]::TEXT[],
  emergency_contacts JSONB, -- [{name, phone, relation}]
  vaccination_status JSONB,
  record_encrypted BOOLEAN DEFAULT TRUE,
  last_updated TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS medical_access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID REFERENCES medical_records(id),
  doctor_id UUID REFERENCES auth.users(id),
  access_level TEXT CHECK (access_level IN ('view_only', 'view_edit', 'full')),
  expires_at TIMESTAMP,
  granted_at TIMESTAMP DEFAULT NOW(),
  access_count INT DEFAULT 0,
  last_accessed TIMESTAMP
);

CREATE TABLE IF NOT EXISTS medical_history_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID REFERENCES medical_records(id),
  event_type TEXT NOT NULL, -- hospitalization, surgery, vaccination, prescription, test
  event_date TIMESTAMP,
  description TEXT,
  provider_name TEXT,
  provider_location TEXT,
  documents JSONB, -- urls to scans/records
  created_at TIMESTAMP DEFAULT NOW()
);

-- Mental Health Support
CREATE TABLE IF NOT EXISTS therapist_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  professional_credentials TEXT,
  specializations TEXT[] DEFAULT ARRAY[]::TEXT[], -- trauma, ptsd, grief, displacement, etc
  languages_spoken TEXT[] DEFAULT ARRAY['en']::TEXT[],
  license_verified BOOLEAN DEFAULT FALSE,
  provides_crisis_support BOOLEAN DEFAULT FALSE,
  availability_json JSONB,
  hourly_rate FLOAT,
  accepts_emergency_cases BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS therapy_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  therapist_id UUID REFERENCES auth.users(id),
  client_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  session_type TEXT CHECK (session_type IN ('individual', 'group', 'crisis')),
  scheduled_at TIMESTAMP,
  duration_minutes INT DEFAULT 60,
  status TEXT CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
  notes TEXT,
  next_session_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS peer_support_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_name TEXT NOT NULL,
  support_topic TEXT NOT NULL, -- grief, displacement, trauma, anxiety, etc
  language_codes TEXT[] DEFAULT ARRAY['en']::TEXT[],
  facilitator_id UUID REFERENCES auth.users(id),
  max_members INT DEFAULT 15,
  meeting_schedule_json JSONB,
  status TEXT CHECK (status IN ('active', 'paused', 'archived')),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_group_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID REFERENCES peer_support_groups(id),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at TIMESTAMP DEFAULT NOW(),
  status TEXT CHECK (status IN ('active', 'inactive', 'removed')),
  sessions_attended INT DEFAULT 0
);

-- Legal Aid Directory
CREATE TABLE IF NOT EXISTS legal_professionals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  license_number TEXT UNIQUE,
  specialization TEXT NOT NULL, -- immigration, refugee_law, human_rights, property, etc
  country_of_practice TEXT,
  languages_spoken TEXT[] DEFAULT ARRAY['en']::TEXT[],
  verified BOOLEAN DEFAULT FALSE,
  verified_by UUID REFERENCES auth.users(id),
  provides_pro_bono BOOLEAN DEFAULT FALSE,
  hourly_rate FLOAT,
  availability_json JSONB,
  success_rate FLOAT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS legal_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  lawyer_id UUID REFERENCES auth.users(id),
  case_type TEXT NOT NULL, -- asylum, visa, residency, documentation, etc
  case_status TEXT CHECK (case_status IN ('open', 'in_progress', 'resolved', 'closed')),
  country_jurisdiction TEXT,
  urgency_level TEXT CHECK (urgency_level IN ('low', 'medium', 'high', 'critical')),
  description TEXT,
  documents_url TEXT,
  case_outcome TEXT,
  started_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS legal_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL, -- guide, template, article, law_summary
  title TEXT NOT NULL,
  content TEXT,
  related_case_types TEXT[] DEFAULT ARRAY[]::TEXT[],
  country_relevant TEXT,
  languages_available TEXT[] DEFAULT ARRAY['en']::TEXT[],
  approved_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Accessibility Features (tracked as configurations)
CREATE TABLE IF NOT EXISTS user_accessibility_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  screen_reader_enabled BOOLEAN DEFAULT FALSE,
  high_contrast_mode BOOLEAN DEFAULT FALSE,
  dyslexia_friendly_font BOOLEAN DEFAULT FALSE,
  font_size_preference TEXT DEFAULT 'medium', -- small, medium, large, xlarge
  closed_captions BOOLEAN DEFAULT FALSE,
  reduce_motion BOOLEAN DEFAULT FALSE,
  language_difficulty TEXT DEFAULT 'advanced', -- simple, intermediate, advanced
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- TIER 4: FORCE MULTIPLIERS
-- ============================================================================

-- Supply Chain Transparency
CREATE TABLE IF NOT EXISTS supply_chain_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID REFERENCES campaigns(id),
  from_entity TEXT NOT NULL, -- donor, organization, warehouse, distribution_point
  from_user_id UUID REFERENCES auth.users(id),
  to_entity TEXT NOT NULL,
  to_user_id UUID REFERENCES auth.users(id),
  to_location TEXT,
  supply_type TEXT NOT NULL,
  quantity INT,
  timestamp TIMESTAMP DEFAULT NOW(),
  gps_verification JSONB, -- {lat, lng, timestamp}
  blockchain_hash TEXT, -- optional blockchain verification
  verification_photo_url TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS supply_impact_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supply_chain_id UUID REFERENCES supply_chain_transactions(id),
  reported_by UUID REFERENCES auth.users(id),
  beneficiary_count INT,
  impact_description TEXT,
  photos_urls TEXT[],
  success_metrics JSONB, -- {lives_helped, meals_distributed, etc}
  created_at TIMESTAMP DEFAULT NOW()
);

-- Mentor Scheduling & Queue
CREATE TABLE IF NOT EXISTS mentor_availability_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  day_of_week INT, -- 0-6 (Sunday-Saturday)
  start_time TIME,
  end_time TIME,
  languages_available TEXT[] DEFAULT ARRAY[]::TEXT[],
  max_mentees_per_slot INT DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mentor_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentee_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  mentor_id UUID REFERENCES auth.users(id),
  priority_level TEXT CHECK (priority_level IN ('normal', 'urgent', 'critical')),
  reason TEXT,
  position_in_queue INT,
  wait_time_estimate_minutes INT,
  status TEXT CHECK (status IN ('waiting', 'assigned', 'in_session', 'completed', 'cancelled')),
  created_at TIMESTAMP DEFAULT NOW(),
  assigned_at TIMESTAMP,
  completed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mentor_escalations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_id UUID REFERENCES mentor_queue(id),
  escalation_reason TEXT NOT NULL,
  escalated_to_manager BOOLEAN DEFAULT FALSE,
  escalated_to_emergency_services BOOLEAN DEFAULT FALSE,
  escalation_timestamp TIMESTAMP DEFAULT NOW()
);

-- Local Organization Directory
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_name TEXT NOT NULL,
  org_type TEXT NOT NULL, -- ngo, government, community_group, faith_based, etc
  mission TEXT,
  country TEXT,
  city TEXT,
  latitude FLOAT,
  longitude FLOAT,
  phone TEXT,
  email TEXT,
  website TEXT,
  verified BOOLEAN DEFAULT FALSE,
  verified_by UUID REFERENCES auth.users(id),
  rating FLOAT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS org_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  service_description TEXT,
  service_category TEXT, -- medical, shelter, food, legal, education, etc
  availability_status TEXT CHECK (availability_status IN ('available', 'limited', 'unavailable')),
  hours_json JSONB, -- {monday: {open: '08:00', close: '17:00'}, ...}
  capacity_remaining INT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS org_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  reviewer_id UUID REFERENCES auth.users(id),
  rating INT CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT,
  service_received TEXT,
  verified_service_user BOOLEAN DEFAULT FALSE,
  helpful_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Donor Impact Dashboard
CREATE TABLE IF NOT EXISTS donor_impact_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  total_donated FLOAT,
  total_campaigns INT DEFAULT 0,
  lives_helped_estimate INT DEFAULT 0,
  impact_score FLOAT,
  last_donation_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS beneficiary_impact_stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES campaigns(id),
  beneficiary_name TEXT,
  story_text TEXT NOT NULL,
  impact_type TEXT NOT NULL, -- health, education, shelter, livelihood, etc
  before_photo_url TEXT,
  after_photo_url TEXT,
  created_by_id UUID REFERENCES auth.users(id),
  approved_by_id UUID REFERENCES auth.users(id),
  approved BOOLEAN DEFAULT FALSE,
  consent_to_share BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS campaign_outcome_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
  metric_type TEXT NOT NULL, -- lives_saved, people_fed, medicines_distributed, etc
  metric_value INT,
  measurement_date TIMESTAMP,
  verified_by UUID REFERENCES auth.users(id),
  supporting_evidence TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_crisis_alerts_location ON crisis_alerts USING GIST (ll_to_earth(latitude, longitude));
CREATE INDEX IF NOT EXISTS idx_crisis_alerts_status ON crisis_alerts(status);
CREATE INDEX IF NOT EXISTS idx_supply_requests_status ON supply_requests(status);
CREATE INDEX IF NOT EXISTS idx_supply_requests_location ON supply_requests USING GIST (ll_to_earth(latitude, longitude));
CREATE INDEX IF NOT EXISTS idx_news_articles_crisis ON news_articles(crisis_id);
CREATE INDEX IF NOT EXISTS idx_medical_records_user ON medical_records(user_id);
CREATE INDEX IF NOT EXISTS idx_therapy_sessions_therapist ON therapy_sessions(therapist_id);
CREATE INDEX IF NOT EXISTS idx_legal_cases_client ON legal_cases(client_id);
CREATE INDEX IF NOT EXISTS idx_organizations_location ON organizations USING GIST (ll_to_earth(latitude, longitude));
CREATE INDEX IF NOT EXISTS idx_mentor_queue_status ON mentor_queue(status);

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

ALTER TABLE crisis_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE supply_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE supply_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE therapy_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE legal_cases ENABLE ROW LEVEL SECURITY;

-- Users can only see their own medical records
CREATE POLICY "medical_records_own_only" ON medical_records
  FOR SELECT USING (auth.uid() = user_id);

-- Only approved doctors can see medical records
CREATE POLICY "medical_records_approved_access" ON medical_records
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM medical_access_grants
      WHERE record_id = medical_records.id
      AND doctor_id = auth.uid()
      AND expires_at > NOW()
    )
  );

-- Users can see their own family connections
CREATE POLICY "family_connections_own" ON family_connections
  FOR SELECT USING (auth.uid() = user_id);

-- Therapists can only see their own clients' sessions
CREATE POLICY "therapy_sessions_therapist" ON therapy_sessions
  FOR SELECT USING (auth.uid() = therapist_id);

-- Clients can see their own therapy sessions
CREATE POLICY "therapy_sessions_client" ON therapy_sessions
  FOR SELECT USING (auth.uid() = client_id);

-- Lawyers can only see their own cases
CREATE POLICY "legal_cases_lawyer" ON legal_cases
  FOR SELECT USING (auth.uid() = lawyer_id);

-- Clients can see their own legal cases
CREATE POLICY "legal_cases_client" ON legal_cases
  FOR SELECT USING (auth.uid() = client_id);
