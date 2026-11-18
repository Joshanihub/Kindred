# Legacy integration-to-Neon migration audit

## Latest verified state

This is a working inventory of remaining work, not a claim that the migration
is complete. Skills code commit `356afa9` deployed to Production as
`dpl_AVUpVStpiSs5pG4k97pYH1rMsiHn` (Ready); its audit follow-up commit
`4aed8ef` deployed as `dpl_3xhcSyNYHP9Gj2mFE33RcRk2waCY` (Ready). The public
Skills listing returned HTTP 200 with an empty class list, and an
unauthenticated enrollment request returned 401. No authenticated Production
create/enroll session was available; the deployed database runtime role remains
unverified.

## Completed slices

| Area | Neon implementation | Verification |
| --- | --- | --- |
| Legacy profile endpoint | `app/api/profile/route.ts`, authenticated with Neon Auth and using the Neon profile repository pattern | `tests/integration/neon-legacy-profile.test.ts` |
| Feature-flag storage | `lib/feature-flags.ts` uses Neon; migration `0006_feature_flags.sql` | `tests/unit/feature-flags.test.ts`; validation-branch schema, seed rows, policies, and checksum verified. |
| Volunteer events and registrations | `app/api/volunteer/route.ts`, `lib/db/volunteers.ts`, volunteer listing page, and dashboard volunteer count use the Neon API/repository | `tests/integration/volunteer-route.test.ts`, `tests/unit/volunteers-repository.test.ts`; validation-branch runtime-role/RLS and capacity checks passed |
| Core supply chain | `app/api/supply-chain/route.ts` uses Neon; migration 0013 | Deployed in commit `0c088af`; authenticated endpoint behavior still requires live user/workflow verification. |
| Medical-record encryption | `lib/db/medical.ts`, `lib/server-encryption.ts`; migration 0014 | Commit `8668b8d` added encrypted records; commit `3d1c98e` makes missing-key deletes return 503 without reserving idempotency, and a retry succeeds after configuration in tests. Production/Preview key configuration and live authorized workflow remain unverified. |
| Family safety and matching | Neon family repositories, encrypted relationship labels, idempotent check-ins, Inngest matching; migrations 0012 and 0015–0017 | Commits `1f22817`, `5695f79`, and `dce796b`; family/matching tests and schema checks passed. Live workflows remain blocked by missing provider configuration and empty production records. |
| SMS/USSD persistence | Neon-backed `lib/sms-ussd-service.ts`; migrations 0018 for `sms_messages` and `ussd_sessions`; SMS/USSD tier actions use Neon Auth | Migration checksum `fb6c3e924d19fb83ae91bf844ccd2ace160d905b9f1369ad17b515cafbd54b84` applied to validation and Production on 2026-11-12; both tables have RLS enabled and four policies each. Commit `a151b9d` is deployed and its unauthenticated tier path returns 401. Live SMS delivery remains unverified. |
| Skills classes and enrollments | `app/api/skills/route.ts` uses Neon Auth, parameterized Neon queries, explicit projections, transaction-local user context, and ownership-aware updates; `app/[locale]/skills/page.tsx` uses the Neon session helper. Migration 0020 adds the tables and forced RLS. | Commit `356afa9` deployed as `dpl_AVUpVStpiSs5pG4k97pYH1rMsiHn` (Ready). Production public list returned 200 with zero classes; unauthenticated enrollment returned 401. Migration 0020 checksum `e541f76775f203b8a6b0a82ac55b9f1ee55ce86d838824d1cc5453da7fce681a` is recorded on validation and Production. Validation `accord_preview_app` has non-bypass RLS; synthetic create/enroll, own-read, other-user-read denial, and unauthorized-update checks passed and test data was removed. Authenticated Production writes and actual runtime identity remain unverified. |

Migration 0007 is `db/migrations/0007_volunteer_metadata_and_registration.sql`;
its SHA-256 recorded in the validation ledger is
`64324bcd48ab948fe198a96f3b07f4383113b448aeac45c9180cbe72c9c791b`.
The additive migration adds `category` and `skills_required` to volunteer
events and installs a security-definer trigger to atomically increment the
confirmed count and reject registrations after capacity is reached.
`db/rollback/0007_volunteer_metadata_and_registration.sql` was exercised
followed by migration reapplication inside a transaction that was rolled back.
No production write was made during the original migration 0007 validation.

The volunteer GET endpoint no longer returns every registrant's profile data
when fetching an event. Public event reads return event/cause data; a user's
registration list requires Neon Auth and the matching application user ID.
This intentionally removes an unauthenticated disclosure of registration
details.

## Remaining Legacy integration integration inventory

The source scan covered `app/`, `components/`, `hooks/`, `lib/`, `utils/`,
`inngest/`, and `tests/`, using imports and calls such as
`@legacy-integration/*`, `legacy-integration.from`, `legacy-integration.auth`, `legacy-integration.channel`,
`legacy-integration.storage`, `legacy-integration.rpc`, and the repository's Legacy integration helper
names. The prior scan found 48 matching paths across the audited directories,
before the Skills cutover. This count includes shared helpers and callers; it
is not a count of endpoints or independent features. The repository-wide scan
has not been rerun since that cutover.

### Routes and API handlers

Fifteen API route files still match active Legacy integration client imports/calls:

- `admin`, `aid-centers`, `legal-aid`, `livelihood`, `mental-health`,
  `mentor-scheduling`, `mentor/messages`, `mentor`, `news`, `organizations`,
  `resources`, `safe-routes`, `tiers`, `translations`, and
  `verification`.
- This list removes the migrated Skills route from the prior inventory; a
  complete repository scan has not yet been rerun.
- Campaigns, donations, the Stripe webhook, Awareness Updates, `/api/me`,
  `/api/profile`, and volunteer routes have Neon-backed implementations, but
  their live external workflows and/or production schema are not thereby
  proven.

### Pages, authentication, and session handling

Multiple localized pages still create/use Legacy integration clients for session checks.
Remaining session calls include
the legal aid, livelihood, maps, mental health, news, and translations
pages. The dashboard still reads donations, community memberships, and safety
check-ins directly from Legacy integration; its volunteer registration count alone now
uses the Neon API. The migration must replace these with Neon Auth and server
API/repository calls, not with a compatibility client.

`lib/api-security.ts` still has a Legacy integration-client-shaped authentication
contract used by legacy routes. The helpers under `lib/legacy-integration/` and
`utils/legacy-integration/` remain, as does `lib/test-rls.ts`. Do not delete these until
all their callers and tests have been migrated. SMS/USSD actions in
`/api/tiers` use Neon Auth; other tier actions still use the legacy contract.

### Database repositories and services

Remaining Legacy integration-backed services include admin analytics, biometric and
verification workflows, blockchain transparency, community utilities,
crisis detection, displacement tracking, emergency mode, knowledge base, NGO
integration, peer review, remittance, resource forecasting, voice, and data
loaders. The SMS/USSD service is committed and uses Neon; provider-backed
delivery remains unverified. `lib/campaign-utils.ts` is also a Legacy integration client
module but has no current source callers identified; verify this before
deciding whether to migrate or remove it.

The Inngest `match-supplies` background function now reads and writes
`supply_requests`, `supply_offers`, and `supply_matches` through Neon, with
migrations 0010 and 0011. Its retry/idempotency and repository tests pass; live
Inngest execution remains blocked by missing provider configuration.

### Realtime, storage, and webhooks

- No `legacy-integration.channel` subscription matched in the current application scan.
  The dashboard still reads safety check-ins directly from Legacy integration; this is a
  data-access migration, not evidence that a Realtime workflow has been
  migrated or verified.
- No direct `legacy-integration.storage`, storage bucket, upload, or signed-URL calls
  matched in the audited TypeScript source. This is not evidence that no
  external upload workflow exists; inspect non-TypeScript integrations and
  operational configuration before removing storage setup.
- The Stripe webhook handler is Neon-backed in source, but actual Stripe
  delivery, retry behavior, and production database compatibility remain
  unverified. Do not equate that with live payment-flow verification.

### Dependencies, configuration, tests, and docs

- `package.json` still directly depends on `@legacy-integration/ssr` and
  `@legacy-integration/legacy-integration-js`; lockfile entries remain. `@neon/auth` itself has a
  nested `@legacy-integration/auth-js` dependency, which is transitive SDK internals and
  must not be mistaken for an application Legacy integration integration.
- `lib/env.ts` still validates Legacy integration environment variables.
- `legacy-integration/config.toml`, `tests/legacy-integration-env.test.ts`, test environment
  fixtures, and the duplicate `lib/legacy-integration/` / `utils/legacy-integration/` helper trees
  remain.
- Legacy integration references remain in maintained checklists/security documentation
  and older audit artifacts. Update documentation only after the referenced
  feature cutovers are verified; preserve historical migration evidence.

## Environment and data blockers

- Validation branch: `br-little-night-bahla261`, project
  `patient-wildflower-96726851`. Migrations 0015–0020 are recorded there;
  migration 0018's checksum and table columns, indexes, RLS flags, and four
  policies per table were verified. The SMS/USSD tables are empty.
- Production branch: `br-holy-unit-bal8qapm`. Migrations 0015–0020 are
  recorded there. Migration 0018's checksum and RLS/policy state were verified;
  the SMS/USSD tables are empty. This schema change does not establish that
  historical Legacy integration SMS/USSD data was exported or transferred.
- No authorized Legacy integration source connection or verified historical export has
  been supplied. User/profile records, passwords, sessions, and application
  data are not claimed as migrated.
- Production and Preview still require separate recoverable
  `MEDICAL_RECORDS_ENCRYPTION_KEY` values and environment-scoped Twilio and
  Inngest configuration. A read-only Vercel environment-name check confirmed
  that `MEDICAL_RECORDS_ENCRYPTION_KEY`, `TWILIO_ACCOUNT_SID`,
  `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `INNGEST_EVENT_KEY`, and
  `INNGEST_SIGNING_KEY` are absent from both Production and Preview. See
  `docs/family-safety-sms.md` for exact requirements.
- The Production database role used by the application has not been verified
  as a least-privilege role that is subject to RLS. Do not claim runtime RLS
  enforcement until the role and policy behavior are tested with it.
- Read-only Production catalog inspection on 2026-11-17 found that
  `neondb_owner` owns every public base table and has `BYPASSRLS`, role-creation,
  and database-creation privileges. `cloud_admin` is a superuser;
  `neon_service` and `neon_superuser` also have `BYPASSRLS`. The
  `accord_local_dev` role is not a superuser and has neither `BYPASSRLS` nor
  role/database creation privileges. Of 39 public base tables, 38 have RLS
  enabled; `schema_migrations` does not. RLS is forced on six tables:
  `feature_flags`, `skill_classes`, `skill_enrollments`,
  `translation_requests`, `translations_completed`, and
  `volunteer_translators`; the other RLS-enabled tables are not forced. These
  are schema and role-inventory findings only, not proof of the Vercel runtime
  identity or effective isolation. A `pg_stat_activity` sample showed no other
  active sessions. `vercel env ls` marks Production `DATABASE_URL` and
  `DIRECT_URL` as secrets, and `vercel env pull` substitutes `[SENSITIVE]`, so
  a safe local connection using those application credentials could not be
  established. Obtain an authorized in-runtime diagnostic or configure the
  deployed app with a confirmed restricted role, then test its RLS behavior.
- A separate direct connection as `accord_local_dev` confirmed it authenticates
  with `BYPASSRLS=false`, but it has `SELECT`, `INSERT`, `UPDATE`, and `DELETE`
  grants on all 39 public base tables, including `schema_migrations`. This
  candidate therefore has broad table grants and is not proven least-privilege;
  it is also not confirmed as the Vercel runtime role. Production data-isolation
  tests using the deployed role were not run.
- Google OAuth credentials/provider setup, custom production SMTP, live signup
  and session verification, actual Stripe delivery, external provider
  workflows, and authenticated Production workflows remain unverified.

## Reproducible scan and checks

Representative source scan:

```powershell
rg --glob "*.{ts,tsx}" "@legacy-integration|legacy-integration\.(from|rpc|auth|storage|channel)|getAuthenticatedServerClient|getAdminClient|getServerLegacy integration" app components hooks lib utils inngest
```

Latest full local checks pass 38 test files and 162 tests, TypeScript
(`npx tsc --noEmit`), and the production build. Full ESLint reports 0 errors
and 4 warnings in maps, news, `SkillClassForm`, and `use-focus-trap`. Production
smoke checks are recorded above; live Twilio and Inngest execution remain
blocked by missing provider configuration. The repository-wide Legacy integration scan
has not yet been rerun after the Skills cutover.
