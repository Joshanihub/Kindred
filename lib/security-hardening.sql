-- ============================================================================
-- KINDRED SECURITY HARDENING & REAL DATA SQL
-- ============================================================================
-- This SQL file implements:
-- 1. Row-Level Security (RLS) policies for all tables
-- 2. Audit logging for sensitive operations
-- 3. Database-level constraints and validations
-- 4. Role-based access control (RBAC)
-- ============================================================================

-- ============================================================================
-- 1. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================
-- These should already be enabled, but ensure they are:

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.awareness_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crisis_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aid_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mental_health_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentor_messages ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. CREATE AUDIT LOG TABLE FOR SENSITIVE OPERATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL, -- 'create', 'update', 'delete', 'auth', 'admin'
  user_id UUID,
  table_name TEXT NOT NULL,
  record_id UUID,
  old_data JSONB,
  new_data JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on audit logs - only admins and system can read
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

-- System can insert audit logs
CREATE POLICY "audit_logs_system_insert" ON public.audit_logs
  FOR INSERT
  WITH CHECK (TRUE);

-- ============================================================================
-- 3. SENSITIVE DATA AUDIT TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_audit_sensitive_operation()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.audit_logs (
    event_type,
    user_id,
    table_name,
    record_id,
    old_data,
    new_data
  ) VALUES (
    TG_OP,
    auth.uid(),
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP = 'DELETE' OR TG_OP = 'UPDATE' THEN row_to_json(OLD) ELSE NULL END,
    CASE WHEN TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN row_to_json(NEW) ELSE NULL END
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Attach triggers to sensitive tables
CREATE TRIGGER tg_audit_donations AFTER INSERT OR UPDATE OR DELETE ON public.donations
  FOR EACH ROW EXECUTE FUNCTION fn_audit_sensitive_operation();

CREATE TRIGGER tg_audit_donations_DELETE AFTER DELETE ON public.donations
  FOR EACH ROW EXECUTE FUNCTION fn_audit_sensitive_operation();

CREATE TRIGGER tg_audit_medical AFTER INSERT OR UPDATE OR DELETE ON public.medical_records
  FOR EACH ROW EXECUTE FUNCTION fn_audit_sensitive_operation();

CREATE TRIGGER tg_audit_legal AFTER INSERT OR UPDATE OR DELETE ON public.legal_cases
  FOR EACH ROW EXECUTE FUNCTION fn_audit_sensitive_operation();

-- ============================================================================
-- 4. RLS POLICIES - USERS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "users_select_own" ON public.users;
DROP POLICY IF EXISTS "users_select_public" ON public.users;
DROP POLICY IF EXISTS "users_update_own" ON public.users;
DROP POLICY IF EXISTS "users_admin_all" ON public.users;

CREATE POLICY "users_select_own" ON public.users
  FOR SELECT
  USING (auth.uid() = id);

-- Users can see other users' public profiles (display_name, avatar)
CREATE POLICY "users_select_public" ON public.users
  FOR SELECT
  USING (
    auth.uid() IS NOT NULL AND
    (display_name IS NOT NULL OR avatar_url IS NOT NULL)
  );

CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "users_admin_all" ON public.users
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

-- ============================================================================
-- 5. RLS POLICIES - DONATIONS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "donations_select_own" ON public.donations;
DROP POLICY IF EXISTS "donations_select_public" ON public.donations;
DROP POLICY IF EXISTS "donations_insert_authenticated" ON public.donations;
DROP POLICY IF EXISTS "donations_admin_all" ON public.donations;

CREATE POLICY "donations_select_own" ON public.donations
  FOR SELECT
  USING (
    auth.uid() = user_id OR
    anonymous = FALSE -- Non-anonymous donations are publicly visible
  );

-- Anyone can see non-anonymous, non-refunded donations for public campaigns
CREATE POLICY "donations_select_public" ON public.donations
  FOR SELECT
  USING (
    anonymous = FALSE AND status = 'succeeded' AND
    EXISTS (
      SELECT 1 FROM public.campaigns
      WHERE campaigns.id = donations.campaign_id
      AND campaigns.status = 'active'
    )
  );

CREATE POLICY "donations_insert_authenticated" ON public.donations
  FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL OR user_id IS NULL -- Anonymous donations allowed
  );

CREATE POLICY "donations_admin_all" ON public.donations
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'moderator')
    )
  );

-- ============================================================================
-- 6. RLS POLICIES - CAMPAIGNS TABLE
-- ============================================================================

DROP POLICY IF EXISTS "campaigns_select_active" ON public.campaigns;
DROP POLICY IF EXISTS "campaigns_insert_authenticated" ON public.campaigns;
DROP POLICY IF EXISTS "campaigns_update_creator" ON public.campaigns;
DROP POLICY IF EXISTS "campaigns_admin_all" ON public.campaigns;

CREATE POLICY "campaigns_select_active" ON public.campaigns
  FOR SELECT
  USING (
    status = 'active' OR
    auth.uid() = created_by OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'moderator')
    )
  );

CREATE POLICY "campaigns_insert_authenticated" ON public.campaigns
  FOR INSERT
  WITH CHECK (
    auth.uid() = created_by AND
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'moderator', 'ngo')
    )
  );

CREATE POLICY "campaigns_update_creator" ON public.campaigns
  FOR UPDATE
  USING (
    auth.uid() = created_by OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

CREATE POLICY "campaigns_admin_all" ON public.campaigns
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

-- ============================================================================
-- 7. RLS POLICIES - MEDICAL & SENSITIVE DATA
-- ============================================================================

DROP POLICY IF EXISTS "medical_records_own_access" ON public.medical_records;
DROP POLICY IF EXISTS "medical_records_provider_access" ON public.medical_records;
DROP POLICY IF EXISTS "medical_records_admin_access" ON public.medical_records;

CREATE POLICY "medical_records_own_access" ON public.medical_records
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "medical_records_provider_access" ON public.medical_records
  FOR SELECT
  USING (
    provider_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

CREATE POLICY "medical_records_admin_access" ON public.medical_records
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

-- ============================================================================
-- 8. RLS POLICIES - LEGAL CASES (HIGHLY SENSITIVE)
-- ============================================================================

DROP POLICY IF EXISTS "legal_cases_own_access" ON public.legal_cases;
DROP POLICY IF EXISTS "legal_cases_lawyer_access" ON public.legal_cases;
DROP POLICY IF EXISTS "legal_cases_admin_access" ON public.legal_cases;

CREATE POLICY "legal_cases_own_access" ON public.legal_cases
  FOR SELECT
  USING (auth.uid() = client_user_id);

CREATE POLICY "legal_cases_lawyer_access" ON public.legal_cases
  FOR ALL
  USING (
    assigned_lawyer_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

CREATE POLICY "legal_cases_admin_access" ON public.legal_cases
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

-- ============================================================================
-- 9. VOLUNTEER TABLES - RLS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "volunteer_events_select" ON public.volunteer_events;
DROP POLICY IF EXISTS "volunteer_events_insert" ON public.volunteer_events;
DROP POLICY IF EXISTS "volunteer_registrations_select" ON public.volunteer_registrations;
DROP POLICY IF EXISTS "volunteer_registrations_insert" ON public.volunteer_registrations;

CREATE POLICY "volunteer_events_select" ON public.volunteer_events
  FOR SELECT
  USING (
    status = 'open' OR
    auth.uid() = created_by OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'moderator')
    )
  );

CREATE POLICY "volunteer_events_insert" ON public.volunteer_events
  FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "volunteer_registrations_select" ON public.volunteer_registrations
  FOR SELECT
  USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM public.volunteer_events
      WHERE volunteer_events.id = volunteer_registrations.event_id
      AND volunteer_events.created_by = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'moderator')
    )
  );

CREATE POLICY "volunteer_registrations_insert" ON public.volunteer_registrations
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 10. COMMUNITY & POSTS - RLS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "community_posts_select" ON public.community_posts;
DROP POLICY IF EXISTS "community_posts_insert" ON public.community_posts;
DROP POLICY IF EXISTS "community_posts_delete" ON public.community_posts;

CREATE POLICY "community_posts_select" ON public.community_posts
  FOR SELECT
  USING (
    status = 'published' OR
    auth.uid() = author_id OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'moderator')
    )
  );

CREATE POLICY "community_posts_insert" ON public.community_posts
  FOR INSERT
  WITH CHECK (auth.uid() = author_id);

CREATE POLICY "community_posts_delete" ON public.community_posts
  FOR DELETE
  USING (
    auth.uid() = author_id OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role IN ('admin', 'moderator')
    )
  );

-- ============================================================================
-- 11. MENTOR & MESSAGES - RLS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "mentor_messages_select" ON public.mentor_messages;
DROP POLICY IF EXISTS "mentor_messages_insert" ON public.mentor_messages;

CREATE POLICY "mentor_messages_select" ON public.mentor_messages
  FOR SELECT
  USING (
    auth.uid() = sender_id OR
    auth.uid() = recipient_id OR
    EXISTS (
      SELECT 1 FROM public.users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

CREATE POLICY "mentor_messages_insert" ON public.mentor_messages
  FOR INSERT
  WITH CHECK (auth.uid() = sender_id);

-- ============================================================================
-- 12. DATABASE VIEWS FOR SECURE DATA ACCESS
-- ============================================================================

-- Public campaigns view (no sensitive data exposed)
DROP VIEW IF EXISTS public.campaigns_public CASCADE;
CREATE VIEW public.campaigns_public AS
  SELECT
    id,
    cause_id,
    title,
    slug,
    description,
    goal_amount,
    raised_amount,
    image_url,
    status,
    featured,
    created_at,
    updated_at,
    (
      SELECT COUNT(*) FROM public.donations
      WHERE donations.campaign_id = campaigns.id
      AND donations.status = 'succeeded'
    ) as donor_count
  FROM public.campaigns
  WHERE status = 'active';

-- Safe user profiles (only public data)
DROP VIEW IF EXISTS public.users_public CASCADE;
CREATE VIEW public.users_public AS
  SELECT
    id,
    display_name,
    avatar_url,
    bio,
    location,
    created_at
  FROM public.users
  WHERE deleted_at IS NULL;

-- ============================================================================
-- 13. DATA VALIDATION CONSTRAINTS
-- ============================================================================

-- Ensure donations are always positive
ALTER TABLE public.donations
  ADD CONSTRAINT check_donation_amount_positive
  CHECK (amount > 0);

-- Ensure emails are valid (basic check)
ALTER TABLE public.users
  ADD CONSTRAINT check_email_format
  CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$');

-- Ensure roles are valid
ALTER TABLE public.users
  ADD CONSTRAINT check_valid_role
  CHECK (role IN ('user', 'moderator', 'admin', 'ngo'));

-- ============================================================================
-- 14. ENVIRONMENT VALIDATION - RUN THESE CHECKS
-- ============================================================================

-- Verify no NULL values in critical fields
SELECT
  'users' as table_name,
  COUNT(*) as null_id_count
FROM public.users
WHERE id IS NULL

UNION ALL

SELECT
  'donations' as table_name,
  COUNT(*) as null_id_count
FROM public.donations
WHERE id IS NULL;

-- Check RLS is enabled
SELECT
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
AND rowsecurity = FALSE;

-- Verify audit logging is working
SELECT COUNT(*) as audit_log_count FROM public.audit_logs;

-- ============================================================================
-- 15. SECURITY RECOMMENDATIONS
-- ============================================================================
-- 
-- 1. NEVER store API keys in environment files - use secure secret management
-- 2. ALWAYS use HTTPS in production (Vercel enforces this)
-- 3. Set LEGACY_INTEGRATION_JWT_SECRET securely in Legacy integration dashboard
-- 4. Monitor audit_logs table regularly for suspicious activity
-- 5. Implement rate limiting per user/IP (already in place via Upstash)
-- 6. Use signed URLs for any file uploads
-- 7. Never expose database URLs in client code
-- 8. Always validate & sanitize user input server-side
-- 9. Use CSRF tokens for all state-changing requests
-- 10. Enable SQL injection prevention at DB & app level
--
-- ============================================================================
