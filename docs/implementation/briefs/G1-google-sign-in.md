# G1: Google sign-in through Neon Auth

## Task brief

### Goal

Add Google OAuth as a method of the existing Neon Managed Auth identity on the
isolated validation branch. Complete the app-side OAuth return path by
validating the signed-in session and creating/synchronizing the ACCORD profile
before routing into the dashboard. Preserve the existing email sign-in.

### Evidence and constraints

- The application already uses `@neon/auth/next` and proxies Neon Auth through
  `app/api/auth/[...path]/route.ts`.
- Validation branch: `br-little-night-bahla261`; its current Neon Auth base URL
  is `https://ep-twilight-cell-bao279w2.neonauth.c-8.eu-central-1.aws.neon.tech/neondb/auth`.
- Neon Auth currently reports Google as a shared provider, with no custom
  client ID. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are now confirmed
  nonempty and identical in `.env` and `.env.local`; their values were not
  read or printed.
- Neon documents the Google provider's authorized redirect URI as
  `{NEON_AUTH_BASE_URL}/callback/google`. The app's `callbackURL` is separate
  and must be an allowlisted trusted origin.
- Better Auth documents account linking as enabled by default when an external
  provider confirms the user's email as verified
  ([account linking](https://www.better-auth.com/docs/concepts/users-accounts#account-linking)).
  Neon Managed Auth does not expose per-provider account-linking policy in its
  branch configuration; verify the live Google behavior before signoff.
- Production branch and credentials must remain untouched. Do not claim a
  complete Google OAuth test until the configured Google Web Client is used in
  a browser through callback, profile creation, persisted session, and a
  protected endpoint.

### Planned change

1. Add a Google sign-in action using the Neon SDK's `signIn.social`.
2. Use a locale-aware ACCORD callback URL after the provider's Neon callback.
3. On the app callback, confirm the Neon session and call the authenticated
   `/api/me` upsert before redirecting to the dashboard.
4. Configure the validation branch's custom Google Web Client using an
   authorized Neon account and record exact callback/origin values without
   recording secrets.
5. Run TypeScript, targeted lint, tests, build, and HTTP smoke checks; label
   any OAuth step blocked by missing provider credentials.

## Brief critique before implementation

- **Redirect distinction:** Registering the app URL as Google's OAuth callback
  is wrong. Google must redirect to Neon Auth's `/callback/google`; Neon Auth
  then returns to ACCORD's locale-aware `callbackURL`.
- **Profile consistency:** OAuth can establish a Neon session without creating
  the app's separate `public.users` row. The callback must call the
  authenticated profile upsert before showing the dashboard.
- **Account linking:** Do not merge accounts in application code based only on
  a submitted email. Rely on Better Auth's verified-provider linking behavior
  and test an already-registered email; disclose that this behavior remains
  unverified until real OAuth credentials and a browser test are available.
- **Provider access:** The local credentials are present, but an explicitly
  scoped Neon CLI update failed with `project not found`. The provider remains
  shared. Do not print or copy secrets into tool output; configure the custom
  provider only after Neon CLI access to the target project is established.
