ALTER TABLE public."user"
  RENAME COLUMN email_verified TO "emailVerified";
ALTER TABLE public."user"
  RENAME COLUMN created_at TO "createdAt";
ALTER TABLE public."user"
  RENAME COLUMN updated_at TO "updatedAt";

ALTER TABLE public.session
  RENAME COLUMN expires_at TO "expiresAt";
ALTER TABLE public.session
  RENAME COLUMN created_at TO "createdAt";
ALTER TABLE public.session
  RENAME COLUMN updated_at TO "updatedAt";
ALTER TABLE public.session
  RENAME COLUMN ip_address TO "ipAddress";
ALTER TABLE public.session
  RENAME COLUMN user_agent TO "userAgent";
ALTER TABLE public.session
  RENAME COLUMN user_id TO "userId";

ALTER TABLE public.account
  RENAME COLUMN account_id TO "accountId";
ALTER TABLE public.account
  RENAME COLUMN provider_id TO "providerId";
ALTER TABLE public.account
  RENAME COLUMN user_id TO "userId";
ALTER TABLE public.account
  RENAME COLUMN access_token TO "accessToken";
ALTER TABLE public.account
  RENAME COLUMN refresh_token TO "refreshToken";
ALTER TABLE public.account
  RENAME COLUMN id_token TO "idToken";
ALTER TABLE public.account
  RENAME COLUMN access_token_expires_at TO "accessTokenExpiresAt";
ALTER TABLE public.account
  RENAME COLUMN refresh_token_expires_at TO "refreshTokenExpiresAt";
ALTER TABLE public.account
  RENAME COLUMN created_at TO "createdAt";
ALTER TABLE public.account
  RENAME COLUMN updated_at TO "updatedAt";

ALTER TABLE public.verification
  RENAME COLUMN expires_at TO "expiresAt";
ALTER TABLE public.verification
  RENAME COLUMN created_at TO "createdAt";
ALTER TABLE public.verification
  RENAME COLUMN updated_at TO "updatedAt";

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."user" TO accord_local_dev;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.session TO accord_local_dev;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.account TO accord_local_dev;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.verification TO accord_local_dev;

CREATE POLICY better_auth_user_service ON public."user"
  FOR ALL TO accord_local_dev
  USING (true)
  WITH CHECK (true);

CREATE POLICY better_auth_session_service ON public.session
  FOR ALL TO accord_local_dev
  USING (true)
  WITH CHECK (true);

CREATE POLICY better_auth_account_service ON public.account
  FOR ALL TO accord_local_dev
  USING (true)
  WITH CHECK (true);

CREATE POLICY better_auth_verification_service ON public.verification
  FOR ALL TO accord_local_dev
  USING (true)
  WITH CHECK (true);
