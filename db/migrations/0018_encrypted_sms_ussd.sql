CREATE TABLE IF NOT EXISTS public.sms_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text,
  phone_hash char(64) NOT NULL,
  encrypted_details text NOT NULL,
  details_hash char(64) NOT NULL,
  message_type text NOT NULL
    CHECK (message_type IN ('ALERT', 'REQUEST', 'CHECKIN', 'RESPONSE')),
  direction text NOT NULL
    CHECK (direction IN ('INBOUND', 'OUTBOUND')),
  provider text NOT NULL
    CHECK (provider IN ('TWILIO', 'AFRICAS_TALKING', 'AWS_SNS')),
  provider_id text UNIQUE,
  idempotency_key text NOT NULL UNIQUE,
  status text NOT NULL
    CHECK (status IN ('PENDING', 'SENT', 'DELIVERED', 'FAILED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sms_messages_user_created
  ON public.sms_messages(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sms_messages_phone_created
  ON public.sms_messages(phone_hash, created_at DESC);

ALTER TABLE public.sms_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sms_messages_owner_read ON public.sms_messages;
CREATE POLICY sms_messages_owner_read ON public.sms_messages
  FOR SELECT USING (
    public.current_user_id() IS NULL
    OR user_id = public.current_user_id()::text
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS sms_messages_owner_insert ON public.sms_messages;
CREATE POLICY sms_messages_owner_insert ON public.sms_messages
  FOR INSERT WITH CHECK (
    public.current_user_id() IS NULL
    OR user_id = public.current_user_id()::text
  );
DROP POLICY IF EXISTS sms_messages_system_update ON public.sms_messages;
CREATE POLICY sms_messages_system_update ON public.sms_messages
  FOR UPDATE USING (public.current_user_id() IS NULL OR public.is_moderator())
  WITH CHECK (public.current_user_id() IS NULL OR public.is_moderator());
DROP POLICY IF EXISTS sms_messages_moderator_delete ON public.sms_messages;
CREATE POLICY sms_messages_moderator_delete ON public.sms_messages
  FOR DELETE USING (public.is_moderator());

CREATE TABLE IF NOT EXISTS public.ussd_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL UNIQUE,
  user_id text,
  phone_hash char(64) NOT NULL,
  encrypted_phone_number text NOT NULL,
  encrypted_session_data text NOT NULL,
  session_data_hash char(64) NOT NULL,
  current_menu text NOT NULL DEFAULT 'MAIN',
  language text NOT NULL DEFAULT 'en',
  status text NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'COMPLETED', 'EXPIRED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ussd_sessions_phone_status
  ON public.ussd_sessions(phone_hash, status, created_at DESC);

ALTER TABLE public.ussd_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ussd_sessions_owner_read ON public.ussd_sessions;
CREATE POLICY ussd_sessions_owner_read ON public.ussd_sessions
  FOR SELECT USING (
    public.current_user_id() IS NULL
    OR user_id = public.current_user_id()::text
    OR public.is_moderator()
  );
DROP POLICY IF EXISTS ussd_sessions_owner_insert ON public.ussd_sessions;
CREATE POLICY ussd_sessions_owner_insert ON public.ussd_sessions
  FOR INSERT WITH CHECK (
    public.current_user_id() IS NULL
    OR user_id = public.current_user_id()::text
  );
DROP POLICY IF EXISTS ussd_sessions_system_update ON public.ussd_sessions;
CREATE POLICY ussd_sessions_system_update ON public.ussd_sessions
  FOR UPDATE USING (public.current_user_id() IS NULL OR public.is_moderator())
  WITH CHECK (public.current_user_id() IS NULL OR public.is_moderator());
DROP POLICY IF EXISTS ussd_sessions_moderator_delete ON public.ussd_sessions;
CREATE POLICY ussd_sessions_moderator_delete ON public.ussd_sessions
  FOR DELETE USING (public.is_moderator());
