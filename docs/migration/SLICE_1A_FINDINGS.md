# Slice 1a findings

Evidence-only analysis on `neon-migration`; no application code or migrations
were changed.

## Existing pattern

`lib/neon.ts` exposes tagged-template `neon()` queries and parameterized
`PoolClient` operations. `withUserContext()` starts a transaction, sets
`app.user_id` with a parameter, runs the operation, commits, and rolls back on
failure. Existing `lib/db/*` modules use tagged templates or `$1`/PoolClient
parameters and explicit SQL. D-1 holds for data access.

Neon Auth is the active provider. `lib/auth/server.ts` resolves configuration,
`lib/auth/application-user.ts` obtains the Neon Auth session and upserts the
application profile, and `lib/auth/user-id.ts` derives a stable application ID.
Role checks must not use user-editable profile data as the sole source; the
existing application profile `role` column is database data and route checks
must pair it with Neon session identity.

## Route audit

`npm run routes:audit` found 35 route files and one issue row:
`app/api/family-reunification/sms/route.ts` is mutation code protected by
Twilio signature verification rather than an application session. It is not
an ordinary two-user API authorization case. The remaining routes passed the
auditor's checks.

## Schema parity

Read-only `DATABASE_URL` inspection of the configured Neon public schema found
39 tables. The expected dev/test branch names were not supplied, and no branch
identifier was printed or inferred. Therefore this result is not confirmed to
be the requested dev branch. No schema changes were made.

The text surface contains 69 regex matches, including one false positive
(`41b1bb2fe4294a13b412a82e65f02e54`) that came from a namespace constant.
Against the configured database's 39 public tables, 12 names are present and
57 names are missing. This result is a hard blocker for porting the legacy
routes and services. The configured database must be confirmed as a dev/test
branch, and the missing Neon schema must be migrated or explicitly excluded
before Slice 1 ports those features.

## Authorization matrix

The legacy migrations contain RLS, but policy coverage is not complete across
all 68 surface tables. For existing Neon migrations, `db/migrations/0001_core.sql`
defines owner/admin role predicates for core tables. The legacy Tier migrations
contain public read and owner predicates for crisis, aid, news, safe routes,
medical, therapists, legal, and other features, but those legacy policies
must be reconciled with the applied Neon migration ledger before they are
treated as current security rules.

No table should rely on a legacy policy without an explicit application
predicate. Owners use application user IDs, moderators/admins use the
server-controlled role lookup, and public reads must whitelist exact columns.

## Disguise lines

On clean `main`, there is no tracked match for the disguise pattern in tracked
project files. It is also absent from the migration branch's application
source. The current 30-line audit count comes from new audit/test tooling and
ignored `.agents` skill content in the local workspace. The `.agents` skill
content is tooling, not application source. No genuine application disguise
was found. No file was edited.

## Worklist order

1. `app/api/family-reunification/sms/route.ts` and `lib/db/family-safety.ts`
2. `app/api/admin/route.ts` and admin data repositories
3. Remaining routes and services in groups of at most ten files
4. Legacy client/helper wrapper and test-RLS files last

The route audit flags only the SMS route as a mutation without an application
auth guard; it has a Twilio signature guard instead. It is also not in the
legacy `.from()`/`.from()` port surface. Slice 1 must not port it as ordinary
session-authenticated code.
