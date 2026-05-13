-- Mentor/Helper System Tables

-- Mentors/Helpers Profile
CREATE TABLE IF NOT EXISTS mentors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  bio TEXT,
  profile_image_url TEXT,
  expertise TEXT[] NOT NULL, -- Array of expertise areas
  languages TEXT[] NOT NULL, -- Array of language codes
  location POINT, -- Geographic coordinates
  city TEXT,
  country TEXT,
  availability TEXT NOT NULL DEFAULT 'part-time', -- full-time, part-time, on-call
  response_time_minutes INT DEFAULT 60,
  is_verified BOOLEAN DEFAULT FALSE,
  verification_date TIMESTAMP,
  rating DECIMAL(3,2) DEFAULT 0,
  total_ratings INT DEFAULT 0,
  in_crisis_mode BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Mentor Expertise Areas
CREATE TABLE IF NOT EXISTS mentor_expertise (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  expertise_area TEXT NOT NULL,
  skill_level TEXT NOT NULL, -- beginner, intermediate, expert
  created_at TIMESTAMP DEFAULT now()
);

-- Mentor Languages
CREATE TABLE IF NOT EXISTS mentor_languages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL,
  proficiency_level TEXT NOT NULL, -- basic, fluent, native
  created_at TIMESTAMP DEFAULT now()
);

-- Mentor Availability/Schedule
CREATE TABLE IF NOT EXISTS mentor_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id UUID NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  day_of_week INT, -- 0-6 (Sunday-Saturday), NULL for always available
  start_time TIME,
  end_time TIME,
  timezone TEXT,
  is_available BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT now()
);

-- Mentee Connections/Requests
CREATE TABLE IF NOT EXISTS mentor_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mentee_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mentor_id UUID NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, accepted, rejected, active, completed
  request_date TIMESTAMP DEFAULT now(),
  accepted_date TIMESTAMP,
  completed_date TIMESTAMP,
  is_crisis_request BOOLEAN DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Real-time Messages/Chat
CREATE TABLE IF NOT EXISTS mentor_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES mentor_connections(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  message_type TEXT DEFAULT 'text', -- text, image, video, file
  media_url TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now()
);

-- Mentor Ratings/Reviews
CREATE TABLE IF NOT EXISTS mentor_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES mentor_connections(id) ON DELETE CASCADE,
  rater_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT,
  is_anonymous BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT now()
);

-- Aid Requests (users seeking help)
CREATE TABLE IF NOT EXISTS aid_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_type TEXT NOT NULL, -- medical, financial, shelter, food, education, etc.
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location POINT, -- Geographic coordinates
  city TEXT,
  country TEXT,
  urgency_level TEXT DEFAULT 'normal', -- low, normal, high, critical
  needed_by_date DATE,
  is_anonymous BOOLEAN DEFAULT FALSE,
  is_verified BOOLEAN DEFAULT FALSE,
  status TEXT DEFAULT 'open', -- open, matched, in_progress, resolved
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Aid Center/Locations
CREATE TABLE IF NOT EXISTS aid_centers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  center_type TEXT NOT NULL, -- hospital, shelter, clinic, food_bank, water_station, community_center
  location POINT NOT NULL,
  address TEXT NOT NULL,
  city TEXT,
  country TEXT,
  phone_number TEXT,
  email TEXT,
  hours_of_operation TEXT,
  services TEXT[],
  is_verified BOOLEAN DEFAULT FALSE,
  verification_source TEXT,
  has_emergency_resources BOOLEAN DEFAULT FALSE,
  has_multilingual_staff BOOLEAN DEFAULT FALSE,
  languages_spoken TEXT[],
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Crisis Alerts
CREATE TABLE IF NOT EXISTS crisis_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  crisis_type TEXT NOT NULL, -- war, earthquake, flood, pandemic, etc.
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location POINT,
  region TEXT,
  country TEXT,
  severity_level INT DEFAULT 1, -- 1-5 scale
  is_active BOOLEAN DEFAULT TRUE,
  started_at TIMESTAMP DEFAULT now(),
  expected_end_date TIMESTAMP,
  verified_sources TEXT[],
  created_by_admin_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Crisis Mode Activation (user-level)
CREATE TABLE IF NOT EXISTS user_crisis_mode (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  is_in_crisis BOOLEAN DEFAULT FALSE,
  crisis_type TEXT,
  location POINT,
  city TEXT,
  country TEXT,
  contacted_at TIMESTAMP,
  resolved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

-- Indexes for performance
CREATE INDEX idx_mentors_user_id ON mentors(user_id);
CREATE INDEX idx_mentors_location ON mentors USING GIST(location);
CREATE INDEX idx_mentors_languages ON mentors USING GIN(languages);
CREATE INDEX idx_mentors_expertise ON mentors USING GIN(expertise);
CREATE INDEX idx_mentor_connections_mentee ON mentor_connections(mentee_user_id);
CREATE INDEX idx_mentor_connections_mentor ON mentor_connections(mentor_id);
CREATE INDEX idx_mentor_connections_status ON mentor_connections(status);
CREATE INDEX idx_mentor_messages_connection ON mentor_messages(connection_id);
CREATE INDEX idx_aid_requests_user ON aid_requests(user_id);
CREATE INDEX idx_aid_requests_location ON aid_requests USING GIST(location);
CREATE INDEX idx_aid_requests_status ON aid_requests(status);
CREATE INDEX idx_aid_centers_location ON aid_centers USING GIST(location);
CREATE INDEX idx_aid_centers_type ON aid_centers(center_type);
CREATE INDEX idx_crisis_alerts_location ON crisis_alerts USING GIST(location);
CREATE INDEX idx_crisis_alerts_active ON crisis_alerts(is_active);
CREATE INDEX idx_user_crisis_mode_active ON user_crisis_mode(is_in_crisis);

-- Enable PostGIS for geographic queries if not already enabled
-- CREATE EXTENSION IF NOT EXISTS postgis;

-- RLS Policies
ALTER TABLE mentors ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentor_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentor_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE aid_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE aid_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_crisis_mode ENABLE ROW LEVEL SECURITY;

-- Mentor Visibility Policy (public profile for verified mentors)
CREATE POLICY "mentors_public_verified" ON mentors
  FOR SELECT
  USING (is_verified = TRUE);

CREATE POLICY "mentors_own_profile" ON mentors
  FOR ALL
  USING (user_id = auth.uid());

-- Mentor Connections Policy
CREATE POLICY "mentor_connections_own" ON mentor_connections
  FOR ALL
  USING (
    mentee_user_id = auth.uid() OR 
    mentor_id IN (SELECT id FROM mentors WHERE user_id = auth.uid())
  );

-- Messages Policy
CREATE POLICY "messages_own_connection" ON mentor_messages
  FOR ALL
  USING (
    connection_id IN (
      SELECT id FROM mentor_connections 
      WHERE mentee_user_id = auth.uid() 
      OR mentor_id IN (SELECT id FROM mentors WHERE user_id = auth.uid())
    )
  );

-- Aid Requests Policy
CREATE POLICY "aid_requests_own" ON aid_requests
  FOR ALL
  USING (user_id = auth.uid());

CREATE POLICY "aid_requests_public" ON aid_requests
  FOR SELECT
  USING (is_verified = TRUE AND is_anonymous = FALSE);

-- Aid Centers Policy (public read)
CREATE POLICY "aid_centers_public" ON aid_centers
  FOR SELECT
  USING (is_verified = TRUE);

-- Crisis Mode Policy
CREATE POLICY "crisis_mode_own" ON user_crisis_mode
  FOR ALL
  USING (user_id = auth.uid());
