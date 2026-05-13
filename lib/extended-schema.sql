-- Extended Schema for Tiers 5-8: Advanced Features
-- Comprehensive database structure for SMS, Voice, AI, Verification, and more

-- ============================================================================
-- TIER 5: CRITICAL INFRASTRUCTURE
-- ============================================================================

-- SMS/USSD Gateway Tables
CREATE TABLE IF NOT EXISTS sms_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  phone_number TEXT NOT NULL,
  message_text TEXT NOT NULL,
  message_type VARCHAR(50), -- 'ALERT', 'REQUEST', 'CHECKIN', 'RESPONSE'
  direction VARCHAR(20), -- 'INBOUND', 'OUTBOUND'
  status VARCHAR(50) DEFAULT 'SENT', -- 'SENT', 'DELIVERED', 'FAILED', 'BOUNCED'
  provider VARCHAR(50), -- 'TWILIO', 'AFRICAS_TALKING', 'AWS_SNS'
  provider_id TEXT,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  delivered_at TIMESTAMP,
  failed_at TIMESTAMP,
  failure_reason TEXT,
  UNIQUE(provider_id)
);

CREATE TABLE IF NOT EXISTS ussd_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  phone_number TEXT NOT NULL,
  session_id TEXT UNIQUE NOT NULL,
  current_menu VARCHAR(100), -- 'MAIN', 'CRISIS_ALERT', 'SUPPLY_REQUEST', etc.
  session_data JSONB, -- Stores user selections
  status VARCHAR(50) DEFAULT 'ACTIVE', -- 'ACTIVE', 'COMPLETED', 'ABANDONED'
  language VARCHAR(10),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

-- Voice Interface Tables
CREATE TABLE IF NOT EXISTS voice_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT UNIQUE NOT NULL,
  command TEXT NOT NULL,
  command_intent VARCHAR(100), -- 'FIND_MENTOR', 'GET_ALERT', 'REQUEST_HELP'
  interpreted_text TEXT, -- What the AI understood
  confidence_score FLOAT,
  response_text TEXT,
  response_audio_url TEXT,
  language VARCHAR(10),
  duration_seconds INTEGER,
  provider VARCHAR(50), -- 'GOOGLE_SPEECH', 'AZURE_SPEECH', 'AWS_TRANSCRIBE'
  created_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP,
  success BOOLEAN
);

-- AI Matching Tables
CREATE TABLE IF NOT EXISTS ai_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID, -- References crisis alerts, supply requests, etc
  request_type VARCHAR(50), -- 'SUPPLY', 'MENTOR', 'SHELTER', 'MEDICAL'
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  matched_with UUID, -- Mentor, org, supplier ID
  match_type VARCHAR(50), -- Type of match (mentor, org, etc)
  confidence_score FLOAT, -- 0-1 how good the match is
  matching_criteria JSONB, -- What factors led to match
  status VARCHAR(50) DEFAULT 'PROPOSED', -- 'PROPOSED', 'ACCEPTED', 'COMPLETED', 'REJECTED'
  ai_model_version VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW(),
  accepted_at TIMESTAMP,
  completed_at TIMESTAMP
);

-- Crisis Detection Tables
CREATE TABLE IF NOT EXISTS crisis_detections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  crisis_alert_id UUID REFERENCES crisis_alerts(id) ON DELETE CASCADE,
  detection_source VARCHAR(50), -- 'NEWS_API', 'TWITTER', 'SATELLITE', 'USER_REPORT', 'COMBINATION'
  detected_at TIMESTAMP NOT NULL,
  confidence_score FLOAT, -- 0-1
  location_lat FLOAT,
  location_lon FLOAT,
  location_name TEXT,
  severity_level VARCHAR(20), -- 'CRITICAL', 'MAJOR', 'MODERATE', 'MINOR'
  crisis_type VARCHAR(50), -- 'CONFLICT', 'NATURAL_DISASTER', 'DISEASE', 'FAMINE'
  affected_population_estimate INTEGER,
  data_sources JSONB, -- Array of sources that detected this
  auto_activation_triggered BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Community Verification Tables
CREATE TABLE IF NOT EXISTS verification_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id UUID NOT NULL, -- Organization, mentor, aid center
  entity_type VARCHAR(50), -- 'ORGANIZATION', 'MENTOR', 'AID_CENTER', 'HELPER'
  voter_id UUID REFERENCES users(id) ON DELETE CASCADE,
  vote_type VARCHAR(20), -- 'VERIFIED', 'UNVERIFIED', 'FLAGGED'
  vote_reason TEXT,
  voter_expertise VARCHAR(50), -- 'MEDICAL_PROFESSIONAL', 'LEGAL_EXPERT', 'COMMUNITY_LEADER', 'REGULAR_USER'
  expertise_verified BOOLEAN DEFAULT FALSE,
  vote_weight FLOAT DEFAULT 1.0, -- Professionals have higher weight
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verification_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id UUID NOT NULL,
  entity_type VARCHAR(50),
  badge_type VARCHAR(50), -- 'MEDICAL_VERIFIED', 'LEGAL_VERIFIED', 'LOGISTICS_VERIFIED', 'MENTAL_HEALTH_VERIFIED'
  verified_count INTEGER DEFAULT 0,
  flagged_count INTEGER DEFAULT 0,
  verification_score FLOAT DEFAULT 0, -- Weighted average
  is_active BOOLEAN DEFAULT TRUE,
  issued_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP,
  issued_by UUID REFERENCES users(id)
);

-- ============================================================================
-- TIER 6: ECOSYSTEM & SCALE
-- ============================================================================

-- NGO Integration Tables
CREATE TABLE IF NOT EXISTS ngo_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  api_key TEXT UNIQUE NOT NULL,
  api_secret TEXT NOT NULL,
  endpoint_url TEXT,
  data_sync_enabled BOOLEAN DEFAULT TRUE,
  sync_frequency VARCHAR(50), -- 'REAL_TIME', 'HOURLY', 'DAILY'
  last_sync_at TIMESTAMP,
  next_sync_at TIMESTAMP,
  sync_status VARCHAR(50) DEFAULT 'ACTIVE', -- 'ACTIVE', 'PAUSED', 'FAILED'
  sync_error_count INTEGER DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ngo_data_feeds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ngo_integration_id UUID REFERENCES ngo_integrations(id) ON DELETE CASCADE,
  feed_type VARCHAR(50), -- 'AID_CENTERS', 'RESOURCES', 'PERSONNEL', 'NEEDS'
  feed_format VARCHAR(20), -- 'JSON', 'CSV', 'XML'
  last_ingested_data JSONB,
  record_count INTEGER,
  last_ingestion_at TIMESTAMP,
  next_ingestion_at TIMESTAMP,
  validation_rules JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Blockchain Transparency Tables
CREATE TABLE IF NOT EXISTS blockchain_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID REFERENCES donations(id) ON DELETE SET NULL,
  transaction_type VARCHAR(50), -- 'DONATION', 'DISTRIBUTION', 'VERIFICATION'
  blockchain_network VARCHAR(50), -- 'ETHEREUM', 'POLYGON', 'STELLAR'
  transaction_hash TEXT UNIQUE,
  block_number BIGINT,
  from_address TEXT,
  to_address TEXT,
  amount DECIMAL(18, 8),
  currency VARCHAR(20),
  nft_token_id TEXT, -- If NFT issued
  nft_metadata_uri TEXT,
  status VARCHAR(50) DEFAULT 'PENDING', -- 'PENDING', 'CONFIRMED', 'FAILED'
  confirmation_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  confirmed_at TIMESTAMP
);

-- Resource Forecasting Tables
CREATE TABLE IF NOT EXISTS resource_forecasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id UUID REFERENCES regions(id) ON DELETE CASCADE,
  forecast_type VARCHAR(50), -- 'SUPPLY_DEMAND', 'SHELTER_NEEDS', 'MEDICAL_SUPPLY', 'FOOD'
  forecast_horizon_days INTEGER, -- 7, 14, 30
  predicted_quantity INTEGER,
  confidence_level FLOAT, -- 0-1
  forecast_model VARCHAR(100), -- 'ARIMA', 'PROPHET', 'LSTM'
  training_data_points INTEGER,
  base_factors JSONB, -- What influenced the forecast
  historical_accuracy_percent FLOAT,
  created_at TIMESTAMP DEFAULT NOW(),
  forecast_date DATE,
  actual_quantity INTEGER,
  actual_recorded_at TIMESTAMP
);

-- Multi-Currency & Remittance Tables
CREATE TABLE IF NOT EXISTS remittance_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  recipient_phone TEXT,
  recipient_country VARCHAR(2),
  amount DECIMAL(15, 2),
  sender_currency VARCHAR(3), -- 'USD', 'GBP', etc
  recipient_currency VARCHAR(3),
  exchange_rate FLOAT,
  fee_amount DECIMAL(15, 2) DEFAULT 0,
  gross_amount DECIMAL(15, 2),
  status VARCHAR(50) DEFAULT 'PENDING', -- 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'
  remittance_provider VARCHAR(50), -- 'WISE', 'STELLAR', 'M_PESA'
  provider_transaction_id TEXT,
  sent_at TIMESTAMP,
  received_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Knowledge Base Tables
CREATE TABLE IF NOT EXISTS knowledge_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category VARCHAR(100), -- 'SURVIVAL', 'MEDICAL', 'LEGAL', 'MENTAL_HEALTH'
  subcategory VARCHAR(100),
  language VARCHAR(10),
  author_id UUID REFERENCES users(id),
  status VARCHAR(50) DEFAULT 'DRAFT', -- 'DRAFT', 'PUBLISHED', 'ARCHIVED'
  community_rating FLOAT, -- Crowd rating
  expert_verified BOOLEAN DEFAULT FALSE,
  expert_id UUID REFERENCES users(id),
  verification_notes TEXT,
  view_count INTEGER DEFAULT 0,
  helpful_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  published_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS knowledge_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID REFERENCES knowledge_articles(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  vote_type VARCHAR(20), -- 'HELPFUL', 'NOT_HELPFUL', 'FLAG_INACCURACY'
  reason TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(article_id, user_id)
);

-- ============================================================================
-- TIER 7: NEXT-LEVEL FEATURES
-- ============================================================================

-- Biometric ID Tables
CREATE TABLE IF NOT EXISTS biometric_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  biometric_id TEXT UNIQUE NOT NULL,
  facial_vector BYTEA,
  fingerprint_vector BYTEA,
  voice_pattern_vector BYTEA,
  iris_pattern_vector BYTEA,
  verification_status VARCHAR(50) DEFAULT 'PENDING', -- 'PENDING', 'VERIFIED', 'FAILED'
  verification_attempts INTEGER DEFAULT 0,
  last_verification_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS biometric_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  biometric_profile_id UUID REFERENCES biometric_profiles(id) ON DELETE CASCADE,
  verification_type VARCHAR(50), -- 'FACIAL', 'FINGERPRINT', 'VOICE', 'IRIS'
  match_score FLOAT, -- 0-1
  verified_at TIMESTAMP,
  verification_location VARCHAR(200),
  verifier_id UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Peer Review & Quality Tables
CREATE TABLE IF NOT EXISTS peer_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_id UUID REFERENCES users(id) ON DELETE CASCADE,
  reviewed_entity_id UUID NOT NULL, -- Mentor, org, aid center
  reviewed_entity_type VARCHAR(50),
  rating_stars INTEGER, -- 1-5
  review_text TEXT,
  review_categories JSONB, -- {'professionalism': 5, 'effectiveness': 4, 'responsiveness': 5}
  reviewer_status VARCHAR(50), -- 'VERIFIED_USER', 'BENEFICIARY', 'EXPERT', 'COMMUNITY_LEADER'
  is_helpful_count INTEGER DEFAULT 0,
  flag_count INTEGER DEFAULT 0,
  status VARCHAR(50) DEFAULT 'PUBLISHED', -- 'PUBLISHED', 'FLAGGED', 'ARCHIVED'
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Admin Analytics Tables
CREATE TABLE IF NOT EXISTS analytics_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_name VARCHAR(100), -- 'ACTIVE_USERS', 'DONATIONS_TODAY', 'MENTORS_ONLINE'
  metric_value FLOAT,
  metric_category VARCHAR(50), -- 'USAGE', 'IMPACT', 'QUALITY', 'COVERAGE'
  region_id UUID REFERENCES regions(id) ON DELETE SET NULL,
  time_period VARCHAR(50), -- 'HOURLY', 'DAILY', 'WEEKLY', 'MONTHLY'
  recorded_at TIMESTAMP,
  previous_value FLOAT,
  change_percent FLOAT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_dashboards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  dashboard_name VARCHAR(100),
  dashboard_type VARCHAR(50), -- 'CRISIS_CENTER', 'IMPACT', 'QUALITY', 'GROWTH'
  configuration JSONB, -- Which metrics to show
  widgets JSONB, -- Custom widgets
  is_default BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- TIER 8: GAME-CHANGING FEATURES
-- ============================================================================

-- Emergency Mode (Offline/Infrastructure Collapse)
CREATE TABLE IF NOT EXISTS emergency_mode_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id UUID REFERENCES regions(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT FALSE,
  mode_type VARCHAR(50), -- 'NO_INTERNET', 'NO_POWER', 'CONFLICT', 'INFRASTRUCTURE_DOWN'
  activated_at TIMESTAMP,
  expected_duration_hours INTEGER,
  deactivated_at TIMESTAMP,
  fallback_communication VARCHAR(50), -- 'SMS', 'MESH_NETWORK', 'RADIO'
  message_queue_size INTEGER DEFAULT 0,
  last_sync_attempt TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS emergency_message_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  message_content TEXT NOT NULL,
  message_type VARCHAR(50), -- 'ALERT', 'REQUEST', 'RESPONSE'
  intended_recipient_id UUID,
  status VARCHAR(50) DEFAULT 'QUEUED', -- 'QUEUED', 'SENT', 'DELIVERED', 'FAILED'
  attempt_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  sent_at TIMESTAMP,
  synced_at TIMESTAMP
);

-- Predictive Displacement Tracking
CREATE TABLE IF NOT EXISTS displacement_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_region_id UUID REFERENCES regions(id) ON DELETE CASCADE,
  destination_region_id UUID REFERENCES regions(id) ON DELETE CASCADE,
  predicted_count INTEGER,
  prediction_confidence FLOAT, -- 0-1
  prediction_horizon_days INTEGER, -- 7, 14, 30
  prediction_factors JSONB, -- Geopolitical factors considered
  model_version VARCHAR(50),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  forecast_date DATE,
  actual_displacement_count INTEGER,
  actual_recorded_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS displacement_flow_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  source_region_id UUID REFERENCES regions(id),
  destination_region_id UUID REFERENCES regions(id),
  estimated_travel_time_days INTEGER,
  status VARCHAR(50) DEFAULT 'PREDICTED', -- 'PREDICTED', 'REGISTERED', 'IN_TRANSIT', 'ARRIVED'
  last_known_location VARCHAR(200),
  last_location_update TIMESTAMP,
  pre_positioned_resources_alert_sent BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Additional helper tables
CREATE TABLE IF NOT EXISTS regions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  country_code VARCHAR(2),
  latitude FLOAT,
  longitude FLOAT,
  population_estimate INTEGER,
  crisis_level VARCHAR(50) DEFAULT 'LOW', -- 'CRITICAL', 'MAJOR', 'MODERATE', 'LOW'
  primary_language VARCHAR(10),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Row Level Security Policies
ALTER TABLE sms_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ussd_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE voice_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE crisis_detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngo_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngo_data_feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE blockchain_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE resource_forecasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE remittance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE biometric_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE biometric_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE peer_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_dashboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_mode_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_message_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE displacement_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE displacement_flow_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE regions ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX idx_sms_user_id ON sms_messages(user_id);
CREATE INDEX idx_sms_phone ON sms_messages(phone_number);
CREATE INDEX idx_sms_created ON sms_messages(created_at DESC);
CREATE INDEX idx_ussd_session ON ussd_sessions(session_id);
CREATE INDEX idx_voice_user ON voice_interactions(user_id);
CREATE INDEX idx_ai_match_status ON ai_matches(status);
CREATE INDEX idx_crisis_detect_source ON crisis_detections(detection_source);
CREATE INDEX idx_verify_entity ON verification_badges(entity_id, entity_type);
CREATE INDEX idx_ngo_sync ON ngo_integrations(last_sync_at);
CREATE INDEX idx_forecast_region ON resource_forecasts(region_id, forecast_date);
CREATE INDEX idx_knowledge_category ON knowledge_articles(category, language);
CREATE INDEX idx_biometric_user ON biometric_profiles(user_id);
CREATE INDEX idx_peer_review_entity ON peer_reviews(reviewed_entity_id);
CREATE INDEX idx_displacement_source ON displacement_predictions(source_region_id);
