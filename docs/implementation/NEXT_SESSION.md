# Next session handoff

## 2026-11-18 Slice 1b evidence pass

- Database guard is installed but refuses until `DATABASE_URL`,
  `EXPECTED_DB_USER=accord_local_dev`, and the dev endpoint are configured.
- The environment URL was not treated as a dev branch without evidence.
- The surface scanner now detects custom channel/realtime/storage/dynamic-table
  patterns. Positive/negative tests pass.
- Custom WebSocket realtime exists in `lib/realtime.ts`; no Supabase channel
  calls were found.
- Inngest supply matching is already Neon SQL, not a Supabase RPC.
- Full ESLint report: 301 files, 2 errors, 4 warnings.
- The Twilio SMS route verifies HMAC/signature and is fail closed.
- Owner choice required: A (recommended), B, or C.

## Slice 1a evidence pass

Completed on `neon-migration`; no application code or migrations were changed.

- `lib/neon.ts` uses parameterized tagged templates or PoolClient `$1`
  transactions and `withUserContext` sets `app.user_id`.
- Neon Auth remains the active auth implementation.
- `npm run routes:audit`: 35 routes, one issue row,
  `app/api/family-reunification/sms/route.ts`, protected by Twilio signature
  rather than an application session.
- `npm run supabase:surface`: 68 table names, 1 RPC,
  0 realtime channels, 0 storage buckets.
- Read-only schema probe: 39 public tables.
- Parity comparison: 12 legacy names present, 57 missing, 1 false positive.
- Missing schema parity blocks application ports until the intended dev/test
  branch is confirmed and missing tables are migrated or explicitly excluded.
- Clean-main tracked disguise matches: none. The 30 audit count comes from
  new test/script tooling and ignored `.agents` skill content.

## Latest update — 2026-11-11

This update supersedes older summary counts and branch/worktree status below.
See the current [Supabase-to-Neon audit](../migration/SUPABASE_NEON_AUDIT.md)
for the classified remaining integrations and validation evidence.

- Current local branch: `main`, HEAD `056d3f6`; commits `fd58244` and
  `056d3f6` are present. `origin/main` remains at `e7803ec`; no push or
  deployment was performed.
- The pre-existing unstaged changes in `lib/ai-matching-engine.ts` and
  `tests/unit/ai-matching.test.ts`, along with generated lint reports, were
  preserved and excluded.
- Added the volunteer Neon slice in this worktree: Neon API/repository,
  localized volunteer listing and dashboard count, tests, migration 0007, and
  rollback. Migration 0007 is applied only to validation branch
  `br-little-night-bahla261`; its checksum is recorded in the audit.
- Neon issued a direct `accord_local_dev` connection for the validation
  branch. Real database tests verified public event access, owner-only
  registration visibility/update behavior, and capacity enforcement. The
  migration rollback/reapply test ran in a transaction and was rolled back.
- Validation: 82 tests passed, TypeScript passed, full ESLint 0 errors / 10
  warnings, production build passed, route audit 0 issues, and migration
  checksum validation passed for 0001–0007.
- Supabase is still active: source scans find 25 API route callers, localized
  session/data callers, 3 pages with realtime subscriptions, and a
  Supabase-backed Inngest supply-matching function. Direct Supabase packages
  and env validation remain. See the audit for category details.
- No production schema or application data was modified for this volunteer
  slice; the previously configured Neon Auth/Vercel settings are documented
  in the historical verification below. Historical Supabase data is not
  migrated. Google OAuth, email signup/session E2E, Stripe delivery,
  production schema reconciliation, and remote CI remain unverified.

Next: inspect and migrate a bounded route/service slice whose required tables
are present and verified on the validation branch. For every new table, add a
checksummed migration and test RLS using the validation runtime role. Continue
to preserve existing user changes; do not stage generated reports, push, or
deploy. Obtain authorized source/export access before planning historical
data transfer, and obtain explicit authorization before production schema
changes.

Continue the Supabase-to-Neon migration from
[STATE.md](STATE.md) and [../migration/ARCHITECTURE.md](../migration/ARCHITECTURE.md).
Neon is the target platform. The latest mandate requires historical data
migration and a Neon-only application. Do not claim source data, accounts,
passwords, or sessions were migrated without reconciliation evidence.

## Prior verified state — 2026-11-11

The following captures earlier Neon Auth/Vercel setup and remains historical
context; the latest migration and worktree state is summarized above.

- Production branch `br-holy-unit-bal8qapm` is the verified default branch of
  project `patient-wildflower-96726851` (`Kindred`). Neon Managed Auth is now
  enabled on Production only; its Auth URL is
  `https://ep-divine-meadow-baucitju.neonauth.c-8.eu-central-1.aws.neon.tech/neondb/auth`.
  The application schema was not migrated or otherwise changed, and no
  historical Supabase data was imported.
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
- Production email/password Auth is enabled with required email verification
  by OTP, and verification email is sent at sign-up. The configured mail
  provider is Neon's shared SMTP, which is for development/testing and is
  rate-limited; configure custom SMTP before production rollout. No test
  mailbox was authorized, so signup, OTP delivery/verification, sessions, and
  profile synchronization remain unverified end to end.
- Vercel project `kindred` (`prj_iE5LsTp5QGDNtv41f0s2c5BUsaKF`) is accessible.
  Production now has `NEON_AUTH_BASE_URL` set to the exact Production Auth URL
  above and a newly generated `NEON_AUTH_COOKIE_SECRET`; both are stored as
  hidden secrets. Deployment `dpl_GJPH7fFuu1rh4TeoZYt1fmd2vjvR` from commit
  `6d34f3d` completed successfully and is Ready; its stable Production alias
  is `kindred-psi-lyart.vercel.app`. The live JWKS and unauthenticated
  `/api/auth/get-session` checks returned HTTP 200, with an empty session as
  expected. Logged-in session behavior is not yet verified.
- Production Google OAuth is not configured. Vercel refuses to pull its
  sensitive `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; the CLI wrote
  `[SENSITIVE]` placeholders, so that attempted configuration was removed
  immediately. No placeholder or shared development provider is active.
  Google must be configured from a verified production credential source.
  Neon reported the exact authorized redirect URI:
  `https://ep-divine-meadow-baucitju.neonauth.c-8.eu-central-1.aws.neon.tech/neondb/auth/callback/google`.
- Project-local Neon skills (Neon, Auth, Postgres) and an OAuth MCP entry
  scoped to project `patient-wildflower-96726851` are installed. `neon.ts`
  declares Auth only; `neon deploy` applied it to Production with env pulling
  disabled, leaving `.env` and `.env.local` untouched. The validation branch
  remains separate and unchanged.
- Local `.env` and `.env.local` database URLs resolve to the production branch
  and migration-owner role, not the validation branch/app role. Do not use
  those URLs for application tests or writes. Neon MCP read checks against
  validation used the `accord_local_dev` role where applicable.
- Supabase remains an active dependency in app routes/pages/services and
  `package.json`; only the Awareness Updates route was migrated in this slice.
  Source credentials or a verified historical export are still unavailable.
- Google OAuth and Stripe webhook delivery have not been verified end to end.
  Custom Google OAuth, production SMTP, and durable rate-limiter configuration
  remain blockers.
- Local checks: the production build passed after Neon tooling setup;
  TypeScript passed; all 54 tests passed; targeted ESLint passed for
  `neon.ts` and the Awareness Updates files; migration checksum validation
  passed for 0001–0005. Runtime tests confirm missing Neon Auth configuration
  returns a safe 503 instead of failing during module import. Existing dotenv
  files were not overwritten.
  Full ESLint still fails with 781 errors and 11 warnings. `routes:audit`
  reports 0 issue rows, and `i18n:audit` reports 60 high-severity locale gaps.
- GitHub Actions status could not be retrieved through the GitHub API (404).
  The local workflow `.github/workflows/ci.yml` exists and Git fetch/push to
  `Joshanihub/Kindred` succeeds, but the GitHub Actions API returns 404 for
  both workflow and run listings; the exact access/configuration cause is not
  confirmed. Do not claim a remote CI result. Local `main` and `origin/main`
  were aligned after the verified push. Untracked lint-report files are
  pre-existing artifacts and must not be staged.

## Next task

**Continue one feature slice at a time; next inspect remaining active
Supabase route callers and migrate a bounded slice.** In parallel, recover
the source inventory for historical migration:

Obtain authorized read-only Supabase access or a verified consistent export.
Capture and review schema, functions, triggers, policies, and data counts
before designing the data mapping. Do not run destructive source operations.

Continue migrating one feature slice at a time while source access is pursued.
Configure and test custom Google OAuth after obtaining a verified Production
credential source. Verify local database URLs as validation-branch
least-privilege credentials before exercising `/api/me` against a live
database. Do not use the migration owner as the app role.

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
- Configure Google OAuth from credentials verified as the Production Google
  OAuth app, add the redirect URI above in Google Cloud, and verify OAuth end
  to end. Vercel CLI does not reveal sensitive env values; do not copy a
  redaction placeholder or assume local values match Production.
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
