# N3-1: Neon Managed Auth boundary

## Task brief

### Goal

Replace the application's Legacy integration Auth boundary with Neon Managed Better
Auth on the isolated `migration-validation` branch. Keep the existing
localized auth pages and preserve sign-up, sign-in, sign-out, session
restoration, verification, and password recovery behavior where supported.
Do not enable Auth on production during this stage.

### Evidence and constraints

- The application has email/password sign-up and sign-in, a forgot/reset
  password flow, a verification page, and protected API routes.
- The production Neon branch must remain untouched. Neon Auth has been
  provisioned only on `br-little-night-bahla261`.
- Legacy integration passwords and sessions are not available for transfer; users must
  register again or use a supported social provider.
- Neon Managed Auth's shared SMTP supports verification codes; verification
  links require custom SMTP.
- API handlers must verify the server-side Neon session and apply application
  ownership checks. A valid session alone does not grant access to another
  user's rows.

### Planned change

1. Add the Neon Auth server singleton and same-origin auth proxy route.
2. Replace browser auth calls in the existing helper and auth pages with
   `@neon/auth/next`.
3. Use a deterministic application UUID mapped to the Better Auth user ID for
   the clean-start `public.users` table.
4. Add a narrow session/profile endpoint and update the auth-required
   middleware/API security boundary.
5. Add environment variable names only to `.env.example`, configure local
   validation credentials in ignored `.env.local`, and test the current
   route/helper behavior.
6. Leave all unrelated Legacy integration database callers untouched in this stage;
   they are still active and must be ported before Legacy integration dependencies can
   be removed.

### Acceptance checks

- Authentication API calls are proxied to the validation branch's Neon Auth.
- A profile ID is stable for the same Better Auth identity and distinct for
  different identities.
- Authentication helpers validate errors and do not log passwords or tokens.
- No production branch auth/schema settings are changed.
- TypeScript and focused tests pass.

## Brief critique before implementation

- **Authentication behavior:** The existing verification page expects
  Legacy integration's session shape and bearer token. Better Auth uses a different
  session/token contract, so a typed compatibility helper is needed at the app
  boundary; a raw method-name substitution is insufficient.
- **Identity mapping:** `public.users.id` is UUID while Better Auth IDs are
  text. Mapping must be deterministic and server-derived, never accepted from
  request input. The DB transaction context must only be set after checking a
  verified Neon session.
- **Managed Auth capability:** Legacy integration password hashes and sessions cannot
  be migrated. This stage must not imply account continuity; re-registration
  and recovery must be communicated before launch.
- **Scope:** This stage does not port the remaining 33 API routes or database
  callers. The SDK and Legacy integration files cannot be removed until those callers
  are migrated.

## Execution evidence and remaining verification

Implemented on the local worktree, targeting only the isolated Neon validation
branch:

- Added the browser/server Auth clients, `/api/auth/[...path]` proxy, user ID
  mapping, `/api/me`, Neon Auth middleware, and Neon-based sign-up, OTP
  verification, sign-in helper, and password reset UI.
- `/api/me` validates profile updates with Zod, checks the server-side Auth
  session, applies per-method rate limits, and returns generic errors while
  logging server-side failures.
- Configured local ignored environment values for the validation Auth URL and
  a generated cookie-signing secret. `.env.example` contains variable names
  only.
- Enabled required OTP email verification on the validation branch. No
  production Auth or schema settings were changed.
- `npx tsc --noEmit`, the project test suite (8 files, 21 tests), targeted
  ESLint for the changed Auth files, and `npm run build` passed.
- The production build's unauthenticated `GET /api/auth/get-session` returned
  HTTP 200 with JSON. This does not verify account creation, email delivery,
  OTP, password recovery, or signed-in session behavior.
- `npm run lint` remains red with 841 errors and 11 warnings across the
  repository; the modified Auth/profile files pass targeted lint. The i18n
  audit still reports 60 high-severity locale gaps.

The Auth stage is **partial**, not complete. A test mailbox has not been
authorized for email delivery, and the local database URLs still target
production; therefore `/api/me` was not exercised. Legacy integration remains active
outside the Auth pages. The next step is to provision/configure a least-
privilege validation runtime connection and verify an approved test account,
then migrate feature routes and remove Legacy integration only after replacement.
