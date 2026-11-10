# Next session handoff

Continue the Supabase-to-Neon migration from
[STATE.md](STATE.md) and [../migration/ARCHITECTURE.md](../migration/ARCHITECTURE.md).
Neon is the target platform. The latest mandate requires historical data
migration and a Neon-only application. Do not claim source data, accounts,
passwords, or sessions were migrated without reconciliation evidence.

## Current status

- Production branch `br-holy-unit-bal8qapm` and its database/Auth settings were
  not modified.
- Validation branch `br-little-night-bahla261` has Neon migrations 0001–0004
  applied. The 13-table core schema and migration 0003 ownership/idempotency
  behavior were verified previously; migration 0004's checksum and
  `accord_local_dev` execute privilege were verified in this turn. No active
  campaign rows were present for a live campaign-read fixture check.
- Neon Managed Auth is enabled on validation only, with email/password and OTP
  verification configured. The local ignored `.env.local` contains validation
  Auth URL and a locally generated cookie secret. Do not print secret values.
- Auth client helpers, localized sign-up/reset/verification pages, `/api/auth`,
  `/api/me`, and Neon middleware are implemented. An unauthenticated
  `GET /api/auth/get-session` against the production build returned `200`
  JSON; this does not verify signup, email delivery, OTP, password reset, or
  database profile access.
- The Google sign-in action is present on both sign-in and sign-up pages. The
  localized OAuth callback checks the Neon session, invokes `GET /api/me` to
  create/synchronize the application profile, then redirects to the dashboard.
  The new `/api/me` route tests pass, but use mocked Neon/Auth boundaries.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are confirmed nonempty and
  identical in `.env` and `.env.local`; values were not read or printed.
  Validation still uses Neon's shared Google provider. A custom-provider
  update explicitly scoped to the ACCORD project and validation branch failed
  with `project not found`; no Neon Auth change occurred. The current Neon CLI
  account's access to ACCORD is unresolved. The provider callback URI is
  `https://ep-twilight-cell-bao279w2.neonauth.c-8.eu-central-1.aws.neon.tech/neondb/auth/callback/google`.
  The local ACCORD callback is `http://localhost:3000/en/auth/callback`.
  `allow_localhost=true`; no trusted-domain change was made.
- Production database URLs remain in local environment files. Do not call
  `/api/me` or run data-changing application flows until `DATABASE_URL` and
  `DIRECT_URL` are verified to target validation with least-privilege
  credentials.
- Supabase is still an active dependency throughout the app, services, and
  routes. Do not remove its packages/config until all callers and protections
  have Neon replacements.
- `npm run lint` currently fails with 837 errors and 11 warnings. Targeted
  Auth/profile and Stripe webhook files pass lint; no rules were disabled.
  `npm run i18n:audit` reports 60
  high-severity locale gaps (209-286 missing keys in non-English files).
- Historical user/data migration is required by the latest mandate but remains
  unstarted. There are no Supabase connection/service credentials in `.env` or
  `.env.local`, and the Supabase CLI is unavailable. Obtain authorized source
  access or a verified export; do not assume the source is empty.
- The new `tests/integration/neon-profile.test.ts` has four route tests
  passing. They do not prove live Neon RLS behavior.
- `app/api/webhooks/stripe/route.ts` now applies the shared durable rate limiter
  after signature verification. Its two focused tests pass. Local Upstash
  Redis rate-limit URL/token assignments are empty; production webhook
  delivery will receive 503 after signature verification if the durable
  limiter is not configured.
- The 13-table schema is only a foundation; feature schemas, route parity,
  ownership checks, Stripe/Twilio flows, realtime replacements, and data
  reconciliation remain incomplete.
- Donation API and campaign API/list/detail pages now use Neon repositories
  locally. Donations use requester ownership and idempotency checks.
  Campaign creation is moderator/admin-only, updates require campaign
  ownership, deletes archive, and public donor counts use a restricted
  aggregate function. Focused integration tests are mocked and do not prove
  live campaign/Auth behavior.
- The Vercel build failure from eager Supabase initialization on
  `/api/donations` was addressed by separating Stripe helpers from the
  legacy SMS/external API module. The legacy admin client now validates
  credentials on first use rather than at module import. `npm run build`
  succeeds with `SUPABASE_SERVICE_ROLE_KEY` empty during route collection;
  actual admin operations still require valid credentials, and other active
  Supabase callers remain.
- Latest checks: `npx vitest run` passed (11 files, 46 tests);
  `npx tsc --noEmit` passed; targeted ESLint for changed campaign/donation
  files passed; `npm run db:migrate -- --check` validated migrations 0001–0004;
  `npm run routes:audit` found 35 route files and 0 issue rows; `npm run build`
  passed without the prior Supabase service-role initialization failure.
  Removed the deprecated `fetchConnectionCache` assignment, so the final build
  no longer reports that warning. `git diff --check` passed.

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
