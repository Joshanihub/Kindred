# Supabase-to-Neon migration audit

## Latest verified state

Audit date: 2026-11-11. This report supersedes earlier repository-wide
Supabase counts in the handoff documents. It is an inventory of remaining work,
not a claim that the migration is complete.

The local branch is `main` at `056d3f6`, two commits ahead of `origin/main`.
The profile and feature-flag Neon migrations are committed locally. The
volunteer migration described below is applied only to validation branch
`br-little-night-bahla261` and is not yet committed. Nothing was pushed or
deployed for this audit.

## Completed slices

| Area | Neon implementation | Verification |
| --- | --- | --- |
| Legacy profile endpoint | `app/api/profile/route.ts`, authenticated with Neon Auth and using the Neon profile repository pattern | `tests/integration/neon-legacy-profile.test.ts` |
| Feature-flag storage | `lib/feature-flags.ts` uses Neon; migration `0006_feature_flags.sql` | `tests/unit/feature-flags.test.ts`; validation-branch schema, seed rows, policies, and checksum verified. The `/api/tiers` handler still uses Supabase for authentication and legacy actions, so that route is not fully migrated. |
| Volunteer events and registrations | `app/api/volunteer/route.ts`, `lib/db/volunteers.ts`, volunteer listing page, and dashboard volunteer count use the Neon API/repository | `tests/integration/volunteer-route.test.ts`, `tests/unit/volunteers-repository.test.ts`; validation-branch runtime-role/RLS and capacity checks passed |

Migration 0007 is `db/migrations/0007_volunteer_metadata_and_registration.sql`;
its SHA-256 recorded in the validation ledger is
`64324bcd48ab948fe198a96f3b07f4383113b448aeac45c9180cbe72c9c791b`.
The additive migration adds `category` and `skills_required` to volunteer
events and installs a security-definer trigger to atomically increment the
confirmed count and reject registrations after capacity is reached.
`db/rollback/0007_volunteer_metadata_and_registration.sql` was exercised
followed by migration reapplication inside a transaction that was rolled back.
No production database was contacted for writes.

The volunteer GET endpoint no longer returns every registrant's profile data
when fetching an event. Public event reads return event/cause data; a user's
registration list requires Neon Auth and the matching application user ID.
This intentionally removes an unauthenticated disclosure of registration
details.

## Remaining Supabase integration inventory

The source scan covered `app/`, `components/`, `hooks/`, `lib/`, `utils/`,
`inngest/`, and `tests/`, using imports and calls such as
`@supabase/*`, `supabase.from`, `supabase.auth`, `supabase.channel`,
`supabase.storage`, `supabase.rpc`, and the repository's Supabase helper
names. The combined scan matched 71 source paths. This count includes shared
helpers and callers; it is not a count of endpoints or independent features.

### Routes and API handlers

Twenty-five API route files still match active Supabase client imports/calls:

- `admin`, `aid-centers`, `community`, `crisis-alerts`,
  `family-reunification`, `family-reunification/sms`, `family-safety`,
  `impact`, `legal-aid`, `livelihood`, `medical`, `mental-health`,
  `mentor-scheduling`, `mentor/messages`, `mentor`, `news`, `organizations`,
  `resources`, `safe-routes`, `skills`, `supply-chain`, `supply-matching`,
  `tiers`, `translations`, and `verification`.
- Campaigns, donations, the Stripe webhook, Awareness Updates, `/api/me`,
  `/api/profile`, and volunteer routes have Neon-backed implementations, but
  their live external workflows and/or production schema are not thereby
  proven.

### Pages, authentication, and session handling

Multiple localized pages still create/use Supabase clients for data reads,
session checks, and/or realtime subscriptions. Remaining session calls include
the crisis, family safety, legal aid, livelihood, maps, medical, mental health,
news, skills, supply hub, and translations pages. The dashboard still reads
donations, community memberships, and safety check-ins directly from Supabase;
its volunteer registration count alone now uses the Neon API. The migration
must replace these with Neon Auth and server API/repository calls, not with a
compatibility client.

`lib/api-security.ts` still has a Supabase-client-shaped authentication
contract used by legacy routes. The helpers under `lib/supabase/` and
`utils/supabase/` remain, as does `lib/test-rls.ts`. Do not delete these until
all their callers and tests have been migrated.

### Database repositories and services

Remaining Supabase-backed services include admin analytics, biometric and
verification workflows, blockchain transparency, community utilities,
crisis detection, displacement tracking, emergency mode, knowledge base, NGO
integration, peer review, remittance, resource forecasting, SMS/USSD, voice,
and data loaders. `lib/campaign-utils.ts` is also a Supabase client module but
has no current source callers identified; verify this before deciding whether
to migrate or remove it.

The Inngest `match-supplies` background function still reads and writes
`supply_requests`, `supply_offers`, and `supply_matches` through the Supabase
admin client. These feature tables are not in the current Neon core migration;
the job needs an independently designed schema/repository migration before
switching its data access.

### Realtime, storage, and webhooks

- Supabase Realtime subscriptions remain in the crisis, family-safety, and
  supply-hub pages. Their crisis, missing-person, safety-check-in, and supply
  tables need a Neon Realtime or other explicitly selected replacement,
  including subscription ownership/privacy tests.
- No direct `supabase.storage`, storage bucket, upload, or signed-URL calls
  matched in the audited TypeScript source. This is not evidence that no
  external upload workflow exists; inspect non-TypeScript integrations and
  operational configuration before removing storage setup.
- The Stripe webhook handler is Neon-backed in source, but actual Stripe
  delivery, retry behavior, and production database compatibility remain
  unverified. Do not equate that with live payment-flow verification.

### Dependencies, configuration, tests, and docs

- `package.json` still directly depends on `@supabase/ssr` and
  `@supabase/supabase-js`; lockfile entries remain. `@neon/auth` itself has a
  nested `@supabase/auth-js` dependency, which is transitive SDK internals and
  must not be mistaken for an application Supabase integration.
- `lib/env.ts` still validates Supabase environment variables.
- `supabase/config.toml`, `tests/supabase-env.test.ts`, test environment
  fixtures, and the duplicate `lib/supabase/` / `utils/supabase/` helper trees
  remain.
- Supabase references remain in maintained checklists/security documentation
  and older audit artifacts. Update documentation only after the referenced
  feature cutovers are verified; preserve historical migration evidence.

## Environment and data blockers

- Validation branch: `br-little-night-bahla261`, project
  `patient-wildflower-96726851`. Migration 0007 is applied and verified there.
  The `accord_local_dev` connection was issued for that branch and used for
  the transactional ownership test: public event reads succeeded, own
  registrations were visible, another user's registration was not visible,
  updating that registration affected zero rows, and a full event rejected a
  second registration without changing the count.
- Production branch: `br-holy-unit-bal8qapm`. No production schema or data was
  changed. The previously observed production branch lacks the application
  tables/migration ledger needed by these APIs; production reconciliation and
  explicit authorization are required before any production DDL or cutover.
- No authorized Supabase source connection or verified historical export has
  been supplied. User/profile records, passwords, sessions, and application
  data are not claimed as migrated.
- Google OAuth credentials/provider setup, custom production SMTP, live signup
  and session verification, Stripe delivery, Vercel deployment, and GitHub CI
  status remain blockers/unverified.

## Reproducible scan and checks

Representative source scan:

```powershell
rg --glob "*.{ts,tsx}" "@supabase|supabase\.(from|rpc|auth|storage|channel)|getAuthenticatedServerClient|getAdminClient|getServerSupabase" app components hooks lib utils inngest
```

Latest full local checks for the volunteer slice: all 82 tests passed;
TypeScript passed; full ESLint reported 0 errors and 10 existing warnings;
the production build passed; route audit reported 0 issue rows; migration
checksum validation passed for 0001–0007. These are local results, not
production, Vercel, or remote CI results.
