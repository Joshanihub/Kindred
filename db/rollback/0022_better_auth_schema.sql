DROP POLICY IF EXISTS better_auth_verification_service ON public.verification;
DROP POLICY IF EXISTS better_auth_account_service ON public.account;
DROP POLICY IF EXISTS better_auth_session_service ON public.session;
DROP POLICY IF EXISTS better_auth_user_service ON public."user";

REVOKE ALL ON TABLE public.verification FROM accord_local_dev;
REVOKE ALL ON TABLE public.account FROM accord_local_dev;
REVOKE ALL ON TABLE public.session FROM accord_local_dev;
REVOKE ALL ON TABLE public."user" FROM accord_local_dev;

ALTER TABLE public.verification
  RENAME COLUMN "expiresAt" TO expires_at;
ALTER TABLE public.verification
  RENAME COLUMN "createdAt" TO created_at;
ALTER TABLE public.verification
  RENAME COLUMN "updatedAt" TO updated_at;

ALTER TABLE public.account
  RENAME COLUMN "accountId" TO account_id;
ALTER TABLE public.account
  RENAME COLUMN "providerId" TO provider_id;
ALTER TABLE public.account
  RENAME COLUMN "userId" TO user_id;
ALTER TABLE public.account
  RENAME COLUMN "accessToken" TO access_token;
ALTER TABLE public.account
  RENAME COLUMN "refreshToken" TO refresh_token;
ALTER TABLE public.account
  RENAME COLUMN "idToken" TO id_token;
ALTER TABLE public.account
  RENAME COLUMN "accessTokenExpiresAt" TO access_token_expires_at;
ALTER TABLE public.account
  RENAME COLUMN "refreshTokenExpiresAt" TO refresh_token_expires_at;
ALTER TABLE public.account
  RENAME COLUMN "createdAt" TO created_at;
ALTER TABLE public.account
  RENAME COLUMN "updatedAt" TO updated_at;

ALTER TABLE public.session
  RENAME COLUMN "expiresAt" TO expires_at;
ALTER TABLE public.session
  RENAME COLUMN "createdAt" TO created_at;
ALTER TABLE public.session
  RENAME COLUMN "updatedAt" TO updated_at;
ALTER TABLE public.session
  RENAME COLUMN "ipAddress" TO ip_address;
ALTER TABLE public.session
  RENAME COLUMN "userAgent" TO user_agent;
ALTER TABLE public.session
  RENAME COLUMN "userId" TO user_id;

ALTER TABLE public."user"
  RENAME COLUMN "emailVerified" TO email_verified;
ALTER TABLE public."user"
  RENAME COLUMN "createdAt" TO created_at;
ALTER TABLE public."user"
  RENAME COLUMN "updatedAt" TO updated_at;
