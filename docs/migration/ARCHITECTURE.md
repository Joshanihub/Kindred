# ACCORD: Neon migration architecture decision record

Date: 2026-11-10
Status: Core schema and Managed Neon Auth are validated on the isolated
`migration-validation` branch. Production remains unchanged; the full
application and data migration is still in progress.

## Slice 1a evidence addendum

- `lib/neon.ts` uses the Neon serverless tagged-template API and
  PoolClient with parameterized `$1` transactions. D-1 holds.
- `lib/auth/server.ts` uses Neon Auth; `getSession()`/`upsertApplicationUser()`
  provide session and application identity. D-2 holds; no auth package change
  is authorized.
- Explicit owner, role, and public predicates must be used instead of
  relying on legacy RLS. D-3 remains mandatory.
- D-4 requires real dev/test Neon branches; the local probe did not confirm
  which branch supplied `DATABASE_URL`, so live isolation tests are blocked.
- D-5 remains in force: at most ten files per slice and tsc green per commit.
- Read-only parity found 39 public tables, with 57 text-derived names missing.
  Slice 1 is blocked until schema and branch identity are confirmed.

## 1. Decision summary

- Database: Neon Postgres, used as the single runtime database for ACCORD.
- Access layer: thin SQL repositories and typed database functions under `lib/db` and `lib/data`, not a raw Supabase client. This keeps the change explicit and avoids mixing Postgres and Supabase-specific APIs.
- Auth: begin with Neon Managed Better Auth and validate the required flows against the repo’s actual requirements; use self-managed Better Auth as the fallback if the project requires features that Managed Better Auth does not support.
- Authorization: application-layer role checks first, backed by server-controlled role data and explicit owner filters. Postgres RLS remains a secondary safeguard and only if the runtime and pooling model is validated for per-request settings.
- Storage: do not assume Supabase Storage is required; if file upload support is needed, prefer S3-compatible object storage instead of a Supabase-specific runtime.
- Realtime: do not port Realtime broadly; use polling/SSE for launch unless the codebase has a clear and necessary realtime requirement that is actually used in production.

## 2. Evidence from this repository

### 2.1 Runtime boundary is still Supabase

Evidence commands run:

```bash
npm ls @supabase/supabase-js @supabase/ssr --depth=0
```

Result:

```text
@supabase/supabase-js@2.105.4
@supabase/ssr@0.10.3
```

This is confirmed in [package.json](../../package.json) and the central client factory in [lib/supabase.ts](../../lib/supabase.ts).

### 2.2 The repository is not a blank-slate migration target

Evidence command run:

```powershell
Get-ChildItem -Recurse -File -Exclude @('node_modules','.next','package-lock.json') | Where-Object { $_.FullName -notmatch '\.next|node_modules|package-lock\.json' } | Select-String -Pattern 'from\(|\.rpc\(|\.auth\.|\.storage\.|\.channel\(|functions\.invoke|createClient\(|createServerClient\(|createBrowserClient\(|NEXT_PUBLIC_SUPABASE|SUPABASE_|supabase\.co|@supabase' -CaseSensitive:$false -List
```

Result:

- 177 files matched the search pattern or were affected by direct source references.
- The strongest live evidence is the central client boundary in [lib/supabase.ts](../../lib/supabase.ts), plus route-level database calls under [app/api](../../app/api) and the page-level auth/session calls under [app/[locale]](../../app/[locale]).

### 2.3 The route layer is substantial and already featureful

Evidence command run:

```powershell
Get-ChildItem app/api -Recurse -Filter route.ts
```

Result:

- 33 `route.ts` files were found under the API tree.

This aligns with the existing route-level services and the app’s route-heavy architecture.

### 2.4 Feature flags are active and database-backed

Evidence in repo:

- [lib/feature-flags.ts](../../lib/feature-flags.ts) reads rows from `feature_flags` and uses `isFeatureEnabled(...)`.
- [app/api/tiers/route.ts](../../app/api/tiers/route.ts) gates high-risk actions behind those checks.

This matters because the ported app must preserve feature gating semantics even while moving off Supabase.

### 2.5 Realtime and RPC are present, but not universal

Evidence from search run:

- `auth.getSession()` and `auth.getUser()` appear in page-level auth flows under [app/[locale]](../../app/[locale]).
- `supabase.channel(...)` appears in pages such as [app/[locale]/crisis/page.tsx](../../app/[locale]/crisis/page.tsx) and [app/[locale]/supply-hub/page.tsx](../../app/[locale]/supply-hub/page.tsx).
- `supabase.rpc(...)` appears in [app/api/volunteer/route.ts](../../app/api/volunteer/route.ts) and [app/api/webhooks/stripe/route.ts](../../app/api/webhooks/stripe/route.ts).
- A direct `supabase.storage` search returned no matches in the app code under `app/` and `lib/`, so Storage is not a confirmed repo-wide requirement from the current codebase.

## 3. Supabase capabilities actually in use

| Area | Evidence in repo | Current usage | Neon replacement | Status |
| --- | --- | --- | --- | --- |
| Database client | [lib/supabase.ts](../../lib/supabase.ts) | Supabase JS client factory and `from()` calls | Neon Postgres client | Required |
| Auth | [app/[locale]](../../app/[locale]), [lib/auth.ts](../../lib/auth.ts) | `auth.getSession()`, `auth.getUser()`, server auth flow | Managed Better Auth or self-managed Better Auth | Required |
| Authorization | [AGENTS.md](../../AGENTS.md), [app/api/tiers/route.ts](../../app/api/tiers/route.ts) | RLS-first design, role checks, feature gating | App roles + optional RLS | Required |
| RPC functions | [app/api/volunteer/route.ts](../../app/api/volunteer/route.ts), [app/api/webhooks/stripe/route.ts](../../app/api/webhooks/stripe/route.ts) | server-side database functions | SQL or repository functions | Required |
| Realtime | [app/[locale]/crisis/page.tsx](../../app/[locale]/crisis/page.tsx), [app/[locale]/supply-hub/page.tsx](../../app/[locale]/supply-hub/page.tsx) | `channel(...)` subscriptions | polling or SSE for launch | Conditional |
| Storage | no direct `supabase.storage` references found | no confirmed project-wide storage layer | object storage via S3-compatible bucket | Conditional |
| Server-side admin path | [app/api/webhooks/stripe/route.ts](../../app/api/webhooks/stripe/route.ts) | service-role client usage | SSL-secured Postgres admin client | Required |

## 4. Access-layer decision

### Option comparison

1. Drizzle ORM
   - Strengths: typed schema, safer query construction, strong TypeScript ergonomics.
   - Risks for this repo: large number of existing raw `supabase.from(...)` queries; it adds a new schema layer that would need to be introduced as part of the migration instead of as a direct code replacement.

2. Plain SQL with thin repository modules
   - Strengths: simplest translation from the repo’s current direct database calls, minimal API surface, easier to audit and replace piece by piece.
   - Risks: more explicit SQL and more maintenance if the schema becomes large.

3. Keep the current Supabase client abstraction
   - Not viable: the repo is explicitly migrating away from Supabase and the underlying client model is not portable to Neon.

### Decision

Use thin repository modules under `lib/db` and `lib/data`, backed by Neon SQL queries and Zod validation, for the first migration pass. This fits the repo’s existing pattern of route-level database work and keeps the change set explicit and reviewable.

This is the least risky decision in a project that already has many route-level calls and no verified data migration to preserve. It does not require a broad new ORM to be introduced before the first route is ported.

## 5. Connection strategy

The current project already depends on `@neondatabase/serverless` in [package.json](../../package.json), which is consistent with Neon’s serverless guidance for Next.js and App Router use. The relevant docs state that the Next.js guide recommends `@neondatabase/serverless` and a `DATABASE_URL` setup for server-side work, alongside note that serverless connections should avoid long-lived connections when the compute is idle.

Relevant page relied on:

- https://neon.com/docs/guides/nextjs

The migration decision is:

- Runtime: one pooled Postgres connection string for application queries.
- Migrations: one separate direct connection string or an explicit migration runner for schema work.
- Query library: serverless-first Postgres driver for Next.js route handlers and server components.

This keeps the app aligned with Neon’s serverless guidance while still separating migration activity from runtime traffic.

## 6. Authentication decision

The required app flows are email verification, password reset, role assignment,
and Google sign-in. Neon Managed Better Auth is the selected provider on the
isolated validation branch. App-side email and Google flows are implemented,
but end-to-end validation remains outstanding; this is not a final
authentication signoff.

### Option comparison

1. Neon Managed Better Auth
   - Strengths: database-bounded auth, branching support, docs that state auth users and sessions live inside the Neon project, and a migration path that targets Supabase-like method names.
   - Risks: unsupported features such as SMS/WhatsApp phone auth, SAML SSO, and Web3 flows are explicitly called out in the migration docs.

2. Self-managed Better Auth on the app host
   - Strengths: same underlying Better Auth library and more flexibility when advanced flows are required.
   - Risks: more application-level setup and operational management.

### Decision and validation gate

Start with Neon Managed Better Auth as the default, but require a flow-by-flow validation against the actual ACCORD requirements before the project standardizes on it.

Relevant pages relied on:

- https://neon.com/docs/guides/neon-auth
- https://neon.com/docs/auth/migrate/from-supabase

Important checks before final signoff:

- email verification flow and UI placement
- password reset flow and redirect UX
- Google OAuth with ACCORD's Google Web Client credentials, callback,
  account-linking behavior, profile creation, persistent session, and
  protected-route access
- admin/moderator role assignment from a server-controlled source
- any phone-auth or SSO requirement that would be unsupported

If anything in that list is unsupported or misaligned, choose self-managed Better Auth instead.

## 7. Authorization model

The repo’s own rules in [AGENTS.md](../../AGENTS.md) are explicit: RLS is treated as the auth system, and user-facing routes must not bypass the authenticated client. This is not a statement that Neon will automatically solve authorization; it is a design requirement for the new app.

Decision:

- Use application-layer ownership checks and role checks as the primary enforcement model.
- Store roles in a server-controlled column, not in user-editable metadata.
- Keep Postgres RLS as a second line of defense if the runtime proves it works cleanly with the chosen Neon connection strategy.

This is safer than a blind “RLS everywhere” migration because the repo has many route handlers and the current app behavior is route-driven rather than a fully normalized, policy-first data design.

## 8. Storage, realtime, and background work

### Storage

No repo-wide `supabase.storage` usage was found in the source tree under `app/` and `lib/`, so the system does not currently show a confirmed project-wide Supabase Storage dependency. If file upload, evidence, or avatar handling becomes a real requirement, use S3-compatible storage rather than a Supabase-specific object service.

### Realtime

The current code uses `supabase.channel(...)` in a few page flows, but the actual usage appears localized rather than a cross-cutting application standard. For a launch-target migration, use polling or SSE for the affected flows until a clearer production need is proven. This keeps the migration simple and reduces new operational complexity.

### Background jobs and external services

The repo already uses Inngest and external integrations such as Stripe/Twilio/Mapbox. Those should remain unchanged because they are not inherently tied to Supabase; the database layer is the migration boundary.

## 9. Port order

The port order should follow the project’s existing route risk and the audit output rather than a broad rewrite.

1. First ports: the two flagged routes from the audit output:
   - [app/api/inngest/route.ts](../../app/api/inngest/route.ts)
   - [app/api/webhooks/stripe/route.ts](../../app/api/webhooks/stripe/route.ts)
2. Then: auth + donation flows and remaining route handlers with `supabase.from(...)` or `rpc(...)` usage.
3. Then: server pages under [app/[locale]](../../app/[locale]) that still call `createClient` and `auth.getSession()`.
4. Last: broader cleanup of environment variables and any stale references to Supabase in config and docs.

This keeps the migration testable and reduces the risk of hidden breakage while preserving the repo’s actual behavior.

## 10. Source database unknowns

The following items could not be confirmed from repository evidence. The
latest migration mandate requires historical data transfer, so these are
unresolved migration inputs rather than out-of-scope items:

- the exact live schema in `public` and auth tables
- whether real data exists in `public` tables, or if the project is empty
- whether any triggers, cron jobs, or DB functions are production-critical
- the exact RLS policy semantics for auth-based rules and admin flows
- whether there are any file buckets or storage objects in the live project

The local `.env` and `.env.local` files have no Supabase connection or service
credential assignments, and the Supabase CLI is unavailable. No source
database connection or export has been made. Obtain authorized read-only source
access or a verified, consistent export before planning data movement; do not
assume the source is empty.

## 11. Assumptions intentionally not made

- We are not assuming the repo can be migrated by replacing a connection string.
- We are not claiming the source Supabase project is empty. Historical data is
  now in scope, but source access or an approved export is not yet available.
- We are not assuming a full ORM is required before the migration starts.
- We are not assuming Managed Better Auth fully covers every flow until the repo’s auth requirements are checked against the current Neon docs.

## 12. Historical migration direction and validation findings

The clean-start direction recorded at an earlier checkpoint is superseded by
the latest migration mandate, which requires historical data migration and a
Neon-only application. No source data has been transferred yet. Preserve
source data and backups until migration acceptance; do not claim the source is
empty, and do not decommission the source project before acceptance.
Supabase password hashes and sessions are not assumed transferable; user
account recovery or re-registration must be planned and communicated.

The initial Neon core schema preserves application UUIDs and adds
`users.auth_user_id` for Managed Better Auth identity mapping. The mapping is
implemented in the application and Neon Auth is enabled only on the isolated
validation branch. This does not migrate Supabase accounts, passwords, sessions, or historical
data. Production Auth remains unchanged.

Core row-level policies use `public.current_user_id()` backed by the
transaction-local `app.user_id` setting. Only trusted server code may set that
value; it must never be accepted directly from an untrusted request. API
authorization and explicit ownership filters remain required. This policy
design is not a substitute for application authentication.

The `migration-validation` branch is isolated from production. The 13-table
core migration has been applied there once and its checksum, tables, RLS
settings, runtime-role privileges, and ownership behavior were checked. The
`accord_local_dev` runtime role still has no schema `CREATE` privilege. Do not
grant DDL privileges to that role.

Neon Managed Auth has also been enabled on the validation branch and configured
for email verification by OTP. The same-origin auth proxy returns an
unauthenticated session response successfully. Sign-up, OTP delivery and
verification, password reset, and authenticated database access have not yet
been exercised end to end. Production schema/Auth settings remain unchanged.

The 13-table core is not the complete application schema. Feature tables, RPC
equivalents, triggers, route authorization, payment/webhook behavior, and
realtime replacements must still be reconciled against repository behavior.
No historical Supabase records, accounts, passwords, or sessions have been
transferred.

### 12.4 Donation and campaign slice implementation

The donation API now uses Neon for its donation, user-profile, and idempotency
operations. Anonymous donation ownership is tracked separately from the
nullable donor profile ID. Stripe PaymentIntent failures remain failures and
do not produce fabricated success-shaped responses.

Campaign API reads and mutations and the campaign listing/detail pages now use
Neon. Creation is moderator/admin-only; edits are creator-scoped; deletion
archives rather than cascading through donation history. A privileged
aggregate returns only succeeded-donation counts. Migration
`0004_public_campaign_donation_count.sql` is applied on the isolated
validation branch with checksum
`8ee0d85247e580e1e91daf90086c6ee2eed7e3f9559563e4d2f153171fb8ef01`.
The target runtime role can execute the aggregate, but the branch currently
has no persistent campaign fixture rows. The opt-in `tests/integration/donation-rls.test.ts`
creates isolated users, campaign, and donations inside a guarded validation
run, verifies reads through `accord_local_dev`, and removes the fixtures in a
cleanup transaction.

The Vercel page-data collection failure for `/api/donations` was caused by a
transitive import that eagerly initialized the Supabase admin client. Stripe
helpers were separated from the legacy SMS/external API module, and the legacy
admin client now initializes only on first use. The production build completes
with `SUPABASE_SERVICE_ROLE_KEY` empty during route collection; runtime admin
operations still require valid credentials. Other Supabase callers remain;
this is not a completed dependency removal.

The complete current Vitest suite passes 46 cases across 11 files; TypeScript,
targeted lint, migration checksum checks, the 35-route audit, and production
build pass. The route auditor recognizes the explicit
`getCurrentApplicationUser()` Auth guard. These tests mock Auth/Neon and do not
establish live OAuth, Stripe delivery, campaign row rendering, historical
migration, or full application parity. The architecture decision and
incomplete migration gates above remain in effect.

### 12.3 Stripe webhook validation delta

At the rate-limit checkpoint, the Stripe webhook applied the durable per-IP
limiter after signature verification at 300 requests per minute, but still
used Supabase persistence and the `increment_raised_amount` RPC. The later
Neon webhook migration is recorded below. Local Upstash limiter values remain
empty, and production deployment configuration has not been verified; the
shared limiter returns 503 when its durable store is unavailable. Do not
release webhook delivery until the durable limiter is configured and tested.

The current webhook uses the Neon `process_stripe_webhook` function through
the application repository. The database function atomically records event
delivery, updates donations, and increments campaign totals only when a
donation first becomes succeeded. Duplicate events are acknowledged, while
database errors and unmatched donation records remain retryable. Migration
0002 is applied to the validation branch. Focused tests cover signature
verification order, limiting, duplicate delivery, retry outcomes, and
database failure; they do not prove live Stripe delivery or production
Upstash availability.

### 12.1 Google OAuth application boundary

The sign-in and sign-up pages use the Neon Managed Auth client's
`signIn.social({ provider: "google", callbackURL })`. Neon Auth handles the
provider callback and OAuth verifier. After returning to the localized ACCORD
callback page, the app verifies the Neon session and calls its authenticated
profile endpoint before navigating to the dashboard.

For validation branch `br-little-night-bahla261`, Neon reports this provider
redirect URI:

```text
https://ep-twilight-cell-bao279w2.neonauth.c-8.eu-central-1.aws.neon.tech/neondb/auth/callback/google
```

The local app landing URL is `http://localhost:3000/en/auth/callback`; this is
not the Google provider redirect URI. Neon Auth reports `allow_localhost=true`,
so no localhost trusted-domain change was required. The Google Web Client
credentials are now confirmed nonempty and identical in `.env` and
`.env.local`; values were not read or printed. Neon Auth still reports the
shared Google provider. An explicitly scoped CLI update using the ACCORD
project and validation branch returned `project not found`; no provider change
was made. The CLI's current account does not have confirmed access to this
project. Provider-specific Google sign-in, account linking, session
persistence, and profile access have not been tested end to end. Production
remains unchanged.

### 12.2 Historical source access and migration status

The latest migration mandate supersedes the earlier clean-start decision.
Historical source schema and data must be inventoried and reconciled, but local
source credentials and the Supabase CLI are currently unavailable. Do not
perform a destructive cutover, infer that no data exists, or report historical
migration complete until source-to-target reconciliation evidence exists.
