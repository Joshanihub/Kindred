# G1: Google Sign-In

Google sign-in is not implemented until provider credentials and a Neon-backed
Better Auth OAuth configuration are available.

Requirements:
- Configure the provider through Better Auth.
- Use the locale-aware ACCORD callback URL.
- Synchronize the authenticated user into `public.users`.
- Test signup, callback, session persistence, profile sync, and a protected
  endpoint with the runtime role.
