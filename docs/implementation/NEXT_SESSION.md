# Next session handoff

Continue the Supabase-to-Neon migration from
[STATE.md](STATE.md) and [../migration/ARCHITECTURE.md](../migration/ARCHITECTURE.md).
Neon is the target platform. The latest mandate requires historical data
migration and a Neon-only application. Do not claim source data, accounts,
passwords, or sessions were migrated without reconciliation evidence.

## Current status (verified 2026-11-11)

- Production branch `br-holy-unit-bal8qapm` was not modified. Read-only
  inspection found its `neondb` public schema has no application tables and
  Neon Auth is not enabled. No historical Supabase data was imported.
- Isolated branch `br-little-night-bahla261` has migrations 0001–0005 recorded
  in `schema_migrations` with matching local SHA-256 checksums. All application
  tables have RLS enabled; the migration ledger itself does not. Public
  `awareness_updates` reads now require `verified = true`, and moderator writes
  remain protected.
- `app/api/awareness-updates` now uses Neon repositories and Neon Auth profile
  authorization, validates query/body inputs, and rate-limits GET/POST.
  Migration 0005 is also reversible via `db/rollback/0005_awareness_verified_public_read.sql`.
  Four focused integration tests pass; the Neon branch has no awareness-update
  rows, so live response fixtures were not available.
- Neon Managed Auth is enabled only on the validation branch. Signup, OTP,
  password reset, session refresh, and live profile synchronization have not
  been verified end to end; no test mailbox was authorized.
- Vercel project `kindred` is accessible. Its Production and Preview
  environments currently do not list `NEON_AUTH_BASE_URL` or
  `NEON_AUTH_COOKIE_SECRET`. The production Neon branch has no Auth integration,
  so do not point deployments at the validation branch or invent production
  values. The latest listed Kindred deployments are failing; no new deployment
  has been triggered from the current local changes.
- Local `.env` and `.env.local` database URLs resolve to the production branch
  and migration-owner role, not the validation branch/app role. Do not use
  those URLs for application tests or writes. Neon MCP read checks against
  validation used the `accord_local_dev` role where applicable.
- Supabase remains an active dependency in app routes/pages/services and
  `package.json`; only the Awareness Updates route was migrated in this slice.
  Source credentials or a verified historical export are still unavailable.
- Google OAuth and Stripe webhook delivery have not been verified end to end.
  Production OAuth/Auth configuration and durable rate-limiter configuration
  remain blockers.
- Local checks: production build passed with `NEON_AUTH_BASE_URL` and
  `NEON_AUTH_COOKIE_SECRET` absent; TypeScript passed; all 54 tests passed;
  targeted ESLint passed for the Awareness Updates files; migration checksum
  validation passed for 0001–0005. Runtime tests confirm missing Neon Auth
  configuration returns a safe 503 instead of failing during module import.
  Full ESLint still fails with 781 errors and 11 warnings. `routes:audit`
  reports 0 issue rows, and `i18n:audit` reports 60 high-severity locale gaps.
- GitHub Actions status could not be retrieved through the GitHub API (404).
  Local `main` is one commit ahead of `origin/main` at `43bda6c`, with the
  Awareness Updates slice still uncommitted. Untracked lint-report files are
  pre-existing artifacts and must not be staged.

## Next task

**Continue one feature slice at a time; next inspect remaining active
Supabase route callers and migrate a bounded slice.** In parallel, recover
the source inventory for historical migration:

Obtain authorized read-only Supabase access or a verified consistent export.
Capture and review schema, functions, triggers, policies, and data counts
before designing the data mapping. Do not run destructive source operations.

Continue migrating one feature slice at a time while source access is pursued.
Establish Neon CLI project access to configure and test custom Google OAuth.
Verify local database URLs as validation-branch least-privilege credentials
before exercising `/api/me` against a live database. Do not use the migration
owner as the app role.

## Commands to run first

```powershell
git status --short
git rev-parse HEAD
npx tsc --noEmit
npx vitest run
npx vitest run tests\integration\stripe-webhook-rate-limit.test.ts
npx eslint proxy.ts app/api/me/route.ts "app/[locale]/auth/sign-in/page.tsx" "app/[locale]/auth/sign-up/page.tsx" "app/[locale]/auth/callback/page.tsx" components/auth/google-sign-in-button.tsx "app/[locale]/auth/reset-password/page.tsx" "app/[locale]/auth/verify-email/page.tsx"
npx eslint app/api/webhooks/stripe/route.ts tests/integration/stripe-webhook-rate-limit.test.ts
npm run routes:audit
npm run build
git diff --check
```

Before any database-writing command, confirm the branch and role using
read-only connection metadata without printing connection strings. Apply DDL
only to the isolated validation branch with a migration-owner credential; the
app must use a separate least-privilege runtime role.

## Outstanding verification

- Exercise signup, OTP send/verify, sign-in, session reload, sign-out, and reset
  using an explicitly approved test mailbox.
- Establish correct Neon CLI project access, configure the custom Google Web
  Client, and verify OAuth end to end; credentials are present but the provider
  remains shared.
- Confirm local `DATABASE_URL` and `DIRECT_URL` are validation-branch
  least-privilege runtime credentials before calling `/api/me`.
- Test `/api/me` only after local DB URLs are confirmed as validation-branch
  runtime credentials.
- Run the full route audit and migrate all active Supabase database/Auth/
  realtime callers before removing Supabase dependencies and environment
  variables.
- Obtain authorized read-only source access or a verified export, then
  reconcile and migrate historical data without destructive source changes.
- Configure and verify the durable rate limiter in the production environment;
  the webhook now returns 503 when the shared limiter is unconfigured or
  unavailable.
- Run full lint and resolve the existing project-wide failures; the targeted
  auth lint passes, but this is not a full lint pass.
- Verify campaign read behavior against validation-branch fixture data before
  treating live campaign output as fully validated.
- No historical source schema/data comparison or production cutover has been
  performed.
