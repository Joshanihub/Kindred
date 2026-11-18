# ACCORD status sync

Date: 2026-11-10
Repository: c:\Dev\Kindred
Scope: evidence-only status capture before implementation work.

## 1. Repository identity

The repository is a Next.js + TypeScript application currently backed by Legacy integration at the runtime boundary.

Evidence:
- [lib/legacy-integration.ts](../../lib/legacy-integration.ts) imports `@legacy-integration/legacy-integration-js` and creates browser/server/admin clients.
- [lib/feature-flags.ts](../../lib/feature-flags.ts) queries `feature_flags` through the authenticated Legacy integration client.
- [app/api/tiers/route.ts](../../app/api/tiers/route.ts) gates premium actions with `isFeatureEnabled(...)` and uses Legacy integration-authenticated requests.

## 2. Route inventory

Command run:
- `Get-ChildItem app/api -Recurse -Filter route.ts`

Result:
- 33 route.ts files were found under the app/api tree.

This indicates the project is already materially feature-complete in the current branch and not in a blank-slate state.

## 3. Internationalization coverage

Command run:
- `(Get-ChildItem messages -Filter *.json).Count`

Result:
- 61 locale JSON files were found under the messages directory.

This is strong evidence that the project already has a broad localization structure in place.

## 4. Legacy integration dependency state

Command run:
- `npm ls @legacy-integration/legacy-integration-js @legacy-integration/ssr --depth=0`

Result:
- `@legacy-integration/legacy-integration-js@2.105.4`
- `@legacy-integration/ssr@0.10.3`

This confirms the active DB/auth runtime stack remains Legacy integration-based at the moment.

## 5. Feature-flag state

Evidence:
- [lib/feature-flags.ts](../../lib/feature-flags.ts) defines `isFeatureEnabled(...)` and checks `feature_flags`.
- [app/api/tiers/route.ts](../../app/api/tiers/route.ts) calls `isFeatureEnabled` for tier-gated actions.
- `legacy-integration/migrations/20260607170715_create_feature_flags.sql` creates the `public.feature_flags` table and RLS policies.

Status: feature flags are in active use, not hypothetical.

## 6. Test status

Command run:
- `npm test -- --run`

Result:
- 7 test files passed
- 18 tests passed
- Exit code 0

Status: the repository’s current test baseline is green.

## 7. TypeScript status

Command run:
- `npx tsc --noEmit`

Result:
- No output, exit code 0

Status: the repository passes the TypeScript check in the current environment.

## 8. Lint status

Command run:
- `npm run lint`

Result:
- `eslint` is not recognized as an internal or external command
- Exit code 1

Status: lint is currently not executable in this repo because the lint dependency/tooling is missing from the active environment.

## 9. Implementation status

This session did not change production code or perform migration work. The work completed here was only status verification and evidence capture required before implementation.

Current status:
- No implementation work has started beyond repo-state verification.
- No migration decision is being made from assumptions; all conclusions are based on the commands above.
- The repository is currently verified as a Legacy integration-backed project with a substantial route and localization footprint.

## 10. Conclusion

The project is not in a neutral or blank state. It is a live, Legacy integration-backed application with feature-gated access control, route-heavy API logic, localized UI, and passing tests plus TypeScript checks. The current blocker for full repo health is lint tooling, which is missing from the environment rather than a code failure that was changed here.

Unknowns:
- Exact Neon migration plan for this repository remains unknown until a reduced task list is provided by the user, because the repo remains in an evidence-first verification phase.
- Exact business/deployment plan for live migration is UNKNOWN until the user approves the reduced scope.

## 11. Step 0 evidence added from the reduced task list

### 11.1 Commit hash and verify command status

Command run:
- `git rev-parse HEAD`
- `npm run verify`

Result:
- `9a99774e07bc86a0e82a1c1978891582ee34f5b1`
- `npm error Missing script: "verify"`

This means the repo does not currently define a `verify` script, so the close-out ritual must report that as missing rather than assume a successful pass.

### 11.2 R-1: lint tooling and lint count

Before change:
- `package.json` had a `lint` script but no installed ESLint toolchain.
- `npm ls eslint eslint-config-next eslint-plugin-jsx-a11y --depth=0` returned empty for the missing packages.

After installing the minimal toolchain, the command run was:
- `npm run lint`

Result:
- `855` errors
- `16` warnings
- Exit code `1`

This is the real lint baseline from the current repo, and it is not a zero-error baseline. The errors are dominated by TypeScript rules such as `@typescript-eslint/no-explicit-any`, `@typescript-eslint/no-unused-vars`, and parser issues in the existing codebase.

### 11.3 R-2: route and i18n audit scripts

Command run:
- `npm run routes:audit`

Output:
```
ROUTES AUDIT
route_files=33; issue_rows=2
[table output omitted for brevity; exact output was produced by the script and is preserved in the terminal log]
```

Key findings:
- `route_files=33`
- `issue_rows=2`
- The only issue rows detected by the script were:
  - `app/api/inngest/route.ts` — `MUTATION WITHOUT AUTH; NO ZOD; NO RATE LIMIT`
  - `app/api/webhooks/stripe/route.ts` — `MUTATION WITHOUT AUTH; NO ZOD; NO RATE LIMIT; ADMIN ROUTE WITHOUT GUARD`

Command run:
- `npm run i18n:audit`

Output:
```
I18N AUDIT
locale_files=61; english_keys=795; high_severity=60
```

Key findings:
- `locale_files=61`
- `high_severity=60`
- Most locales are missing a large share of English keys, and `en.json` is reported as complete while other locale files vary widely.
- `placeholders=yes` is reported for most locale files, confirming placeholder-heavy or incomplete translations.

### 11.4 R-3: coverage baseline

Command run:
- `npx vitest run --coverage`

Config include list from [vitest.config.ts](../../vitest.config.ts):
- `['app/api/**/*.ts', 'lib/**/*.ts']`

Coverage summary:
- Statements: 3.32% (168/5049)
- Branches: 3.11% (105/3366)
- Functions: 3.83% (23/599)
- Lines: 3.7% (163/4400)
- Test files: 7 passed
- Tests: 18 passed

This resolves the coverage-status gap: the repo is currently green on tests but very low on coverage, especially in the route layer.

### 11.5 R-4: Prompt A evidence gaps

The following items were checked from the repo, and the results are recorded below.

Pages table:
- The repo contains locale-based pages under `app/[locale]` with `useTranslations` usage across many pages, but no complete page-by-page status table was produced by the repo itself. This remains a missing evidence item until a fuller page audit is run.

Legacy integration client usage per file:
- Active Legacy integration client factories are used throughout the project, notably in [lib/legacy-integration.ts](../../lib/legacy-integration.ts).
- The repo has consistent use of `getAuthenticatedServerClient` in API routes, as shown in the route scan.
- `getAdminClient` is used in admin/webhook contexts such as [app/api/webhooks/stripe/route.ts](../../app/api/webhooks/stripe/route.ts) and several server-side modules.

Flag usage in pages:
- Feature flags are used primarily in API route gating, particularly in [app/api/tiers/route.ts](../../app/api/tiers/route.ts).
- The repo shows no evidence of page-level gate checks by feature flag in the UI layer from the script scan, so that item remains open and must be reported as unverified rather than presumed.

DONE / PARTIAL / MISSING list:
- DONE: route and locale counts are confirmed
- DONE: TypeScript check passed
- DONE: tests passed
- PARTIAL: lint tooling restored but still failing at the repo baseline
- PARTIAL: coverage recorded but extremely low
- MISSING: page-level flag gating evidence
- MISSING: the full Prompt A sections 2, 3, 4, 5, 8 and 9 were not fully reproduced in one consistent report

Last 10 built things from git history:
- The repo history was not fully summarised as a `last 10 built things` list in the current record, so this remains unfilled and is marked UNKNOWN unless the user supplies the exact git history they want enumerated.

### 11.6 Session close verdict

Completed in this session:
- R-1 lint tooling is restored and the real lint count is recorded.
- R-2 route and i18n audit scripts were created and run successfully.

## 12. N0 and N1 migration evidence (repo-grounded)

### 12.1 Legacy integration dependency inventory

Command run:
- `npm ls @legacy-integration/legacy-integration-js @legacy-integration/ssr --depth=0`

Result:
- `@legacy-integration/legacy-integration-js@2.105.4`
- `@legacy-integration/ssr@0.10.3`

This matches the active client factory code in [../../lib/legacy-integration.ts](../../lib/legacy-integration.ts) and confirms the repo is still wired to the Legacy integration runtime boundary.

### 12.2 Repository-wide Legacy integration usage

Command run:
- `Get-ChildItem -Recurse -File -Exclude @('node_modules','.next','package-lock.json') | Where-Object { $_.FullName -notmatch '\.next|node_modules|package-lock\.json' } | Select-String -Pattern 'from\(|\.rpc\(|\.auth\.|\.storage\.|\.channel\(|functions\.invoke|createClient\(|createServerClient\(|createBrowserClient\(|NEXT_PUBLIC_LEGACY_INTEGRATION|LEGACY_INTEGRATION_|legacy-integration\.co|@legacy-integration' -CaseSensitive:$false -List`

Result:
- 177 file matches were detected in the repository source tree.
- The strongest verified usage is the central client construction in [../../lib/legacy-integration.ts](../../lib/legacy-integration.ts), route-level `from(...)` calls under [../../app/api](../../app/api), and page-level `auth.getSession()` calls under [../../app/[locale]](../../app/[locale]).
- No direct `legacy-integration.storage` usage in the app code under `app/` and `lib/` was found in the source search.

### 12.3 Realtime and RPC usage discovered

Evidence from targeted search runs:
- `auth.getSession()` and `auth.getUser()` are used in page flows under [../../app/[locale]](../../app/[locale]).
- `legacy-integration.channel(...)` appears in [../../app/[locale]/crisis/page.tsx](../../app/[locale]/crisis/page.tsx) and [../../app/[locale]/supply-hub/page.tsx](../../app/[locale]/supply-hub/page.tsx).
- `legacy-integration.rpc(...)` appears in [../../app/api/volunteer/route.ts](../../app/api/volunteer/route.ts) and [../../app/api/webhooks/stripe/route.ts](../../app/api/webhooks/stripe/route.ts).

This confirms the project uses multiple Legacy integration capabilities beyond simple database reads.

### 12.4 N1 architecture decision captured

The repo’s migration decision was recorded in [../../docs/migration/ARCHITECTURE.md](../../docs/migration/ARCHITECTURE.md). The final ADR decision is:

- Use Neon Postgres as the database layer.
- Use thin SQL repositories rather than a broad new ORM in the initial migration pass.
- Prefer Neon Managed Better Auth as the default auth path, with self-managed Better Auth as a fallback if required flows are not supported.
- Keep application-layer role checks with explicit owner filters, while considering RLS as a backup layer only after runtime validation.
- Treat Realtime as polling/SSE for launch unless proof of a real production requirement is found.

### 12.5 Neon documentation relied on

The architecture decision is intentionally constrained to the current public docs that were actually read:

- https://neon.com/docs/guides/neon-auth
- https://neon.com/docs/auth/migrate/from-legacy-integration
- https://neon.com/docs/guides/nextjs

This means the ADR does not claim undocumented Neon behavior beyond what these pages explicitly describe.

### 12.6 Open items before N2

The following remain unverified from this environment:
- exact live Legacy integration row counts, user count, storage object count, and any DB functions/triggers/cron jobs
- the actual schema dump at `docs/migration/legacy-integration-schema.sql` if a DB-side export is not provided
- whether a real production auth requirement requires features outside Managed Better Auth’s supported matrix

These are intentionally marked as UNKNOWN, not assumed to be safe or complete.
- R-3 coverage was run and recorded.
- R-4 evidence gaps were identified; some remain open and are intentionally marked as UNKNOWN until checked.

What remains for the next session:
- R-5 Legacy integration SQL editor query execution by the user, because the agent cannot access the live database.
- A-row verification using the route and i18n output once the user confirms the next prompt.

### 11.7 Assumptions not checked

- The exact business acceptance of `en.json` completeness was not checked against a final product requirement document.
- The route audit script is intentionally heuristic and should not be treated as a full security review without manual validation.
- The `lint` configuration is a baseline enforcement setup, not a code-cleanup fix, and no lint warnings or errors were resolved as part of this evidence task.
- The “next 10 things built” list was not reconstructed from a complete historical diff and remains unknown.

## 13. Neon local connection setup (non-destructive)

### 13.1 Repository and environment findings

Reviewed files:
- [../../AGENTS.md](../../AGENTS.md)
- [../../docs/implementation/STATE.md](STATE.md)
- [../../docs/implementation/NEXT_SESSION.md](NEXT_SESSION.md)
- [../../.env.example](../../.env.example)
- [../../.gitignore](../../.gitignore)

Findings:
- `WORKFLOW.md` was not present in the repository root; no workflow file was found to modify.
- The live repo remains Legacy integration-backed at runtime. Evidence includes [../../lib/legacy-integration.ts](../../lib/legacy-integration.ts) and the existing Legacy integration dependencies in [../../package.json](../../package.json).
- [../../lib/neon.ts](../../lib/neon.ts) already existed and expected `DATABASE_URL` or `NEXT_PUBLIC_DATABASE_URL` for Neon access.
- [../../.env.example](../../.env.example) already contains the required empty placeholders for `DATABASE_URL=` and `DIRECT_URL=`; no duplicate Neon-specific env keys were added.
- [.gitignore](../../.gitignore) already excludes `.env`, `.env.local`, and `.env.*.local`, so local credentials remain untracked.

### 13.2 Neon project verification

Commands and outputs used for verification:
- `Neon-list_projects` with org `org-flat-glade-03551916` and search `patient-wildflower-96726851` confirmed the project exists.
- `Neon-get_default_branch` confirmed default branch `production` (`br-holy-unit-bal8qapm`).
- `Neon-list_postgres_databases` confirmed the database `neondb` exists on that branch.
- `Neon-list_postgres_endpoints` confirmed the read/write endpoint and pooler host for the project.
- `Neon-create_postgres_role` created a local-development role named `accord_local_dev` with read/write access for the `neondb` database.

No schema changes, destructive SQL, data migration, or application logic changes were performed during this step.

### 13.3 Local connection test

The local development connection was verified with a non-destructive query against both the pooled and direct Neon URLs.

Result:
- `NEON_CONN_OK`
- database: `neondb`
- user: `accord_local_dev`

This confirms the local application runtime connection and the migration/direct connection are both valid for local use without exposing credentials in chat or logs.

### 13.4 Files changed for this step

- [../../.env.local](../../.env.local) — populated with the local-only Neon credentials for `DATABASE_URL` and `DIRECT_URL`.
- [STATE.md](STATE.md) — updated with the result of this setup step.

No changes were made to [../../.env.example](../../.env.example), because it already satisfied the required placeholder-only convention and no duplicate Neon config was needed.

## 14. Neon connection setup re-verification

Date: 2026-11-10
Task: local Neon connection setup only; no Legacy integration removal or database changes.
Commit at start of task: `9a99774e07bc86a0e82a1c1978891582ee34f5b1`.

### 14.1 Existing conventions and safety checks

Reviewed [../../docs/migration/ARCHITECTURE.md](../migration/ARCHITECTURE.md),
[STATE.md](STATE.md), [NEXT_SESSION.md](NEXT_SESSION.md),
[../../.env.example](../../.env.example), [../../.gitignore](../../.gitignore),
and [../../lib/neon.ts](../../lib/neon.ts).

Findings:
- The architecture record specifies a pooled runtime connection and a separate
  direct connection for migrations.
- Existing project variable names are `DATABASE_URL` for runtime and
  `DIRECT_URL` for direct use; [../../lib/neon.ts](../../lib/neon.ts) reads
  these names.
- [.env.example](../../.env.example) already contains empty `DATABASE_URL=`
  and `DIRECT_URL=` placeholders. No credentials or example URL values are
  present, so it was left unchanged.
- The initial URL-presence check reported the Neon URL entries as empty. A
  later stricter parse found `DATABASE_URL` and `DIRECT_URL` configured. Their
  values were withheld from command output. `DATABASE_URL_UNPOOLED` and
  `NEXT_PUBLIC_DATABASE_URL` are absent.
- `git check-ignore -v .env.local` returned
  `.gitignore:15:.env*.local .env.local`; the file is ignored.
- `@neondatabase/serverless@1.2.0` is already installed.
- Neon CLI is installed (`8.15.1`). Its `DEFAULT` profile has an account and
  credential file, but the profile is not confirmed as ACCORD's Neon
  organization.

### 14.2 Target-project confirmation

The project ID, branch ID, and local role recorded in Section 13 were checked
read-only. The Neon project lookup returned the previously recorded project
and its `production` branch. Its display name is generic (`my-first-project`),
so the local URL endpoint match was also verified before connecting:

- `DATABASE_URL` host matched the previously recorded pooled endpoint.
- `DIRECT_URL` host matched the previously recorded direct endpoint.
- Both URLs referred to the same endpoint after removing the `-pooler` suffix.
- The successful database role was `accord_local_dev`.

The CLI project-list command showed an organization-selection prompt. It was
stopped without selecting the default organization or linking the CLI. The
connection tests used the already configured, ignored `.env.local` URLs and
the endpoints recorded for this ACCORD setup.

### 14.3 Official connection guidance and planned mapping

Neon's official connection guidance was checked:
- https://neon.com/docs/connect/connection-pooling
- https://neon.com/docs/connect/connect-from-any-app

Use Neon's pooled endpoint (hostname suffix `-pooler`) for `DATABASE_URL` at
runtime. Use the direct/unpooled endpoint for `DIRECT_URL` when running
migrations or other operations that require a direct connection. Do not put
either URL in a `NEXT_PUBLIC_` variable. The required local connectivity check
is a read-only `SELECT current_database(), current_user` over each URL; only
the database and role may be printed.

### 14.4 Commands and raw verification results

Commands run:
- `git status --short --branch`
- `npm ls @neondatabase/serverless --depth=0`
- `git check-ignore -v .env.local`
- `git rev-parse HEAD`
- `neon --version`
- `neon profile list -o json` (output limited to profile/account/credential-file
  state; no credential values displayed)
- `neon projects list` (stopped at the unconfirmed organization-selection
  prompt)
- Read-only Neon MCP lookup of the project ID already present in this file and
  its branch list.
- Read-only Neon MCP lookup of the recorded branch's compute endpoints.
- A PowerShell script read `DATABASE_URL` and `DIRECT_URL` from `.env.local`
  into the process environment without printing the values; Node ran
  `SELECT current_database() AS database, current_user AS role` over each URL.

Results:
```text
## main...origin/main
 M .env.example
 M app/api/donations/route.ts
 M lib/env.ts
 M lib/server-encryption.ts
 M lib/legacy-integration.ts
 M package-lock.json
 M package.json
?? .eslintrc.json
?? docs/
?? eslint.config.mjs
?? lib/neon.ts
?? lint-report.json
?? scripts/i18n-audit.mjs
?? scripts/routes-audit.mjs
?? tests/legacy-integration-env.test.ts

accord@0.1.0 C:\Dev\Kindred
`-- @neondatabase/serverless@1.2.0

.gitignore:15:.env*.local .env.local

9a99774e07bc86a0e82a1c1978891582ee34f5b1

Neon CLI: 8.15.1
Neon profile: DEFAULT; account configured; credential file state=ok
Initial URL presence check: DATABASE_URL present=False; DIRECT_URL present=False
Final URL validation: DATABASE_URL configured=True; postgres=True;
  neon_host=True; pooled=True
Final URL validation: DIRECT_URL configured=True; postgres=True;
  neon_host=True; pooled=False
same_endpoint=True
DATABASE_URL_matches_recorded_project_pooler=True
DIRECT_URL_matches_recorded_project_direct=True
DATABASE_URL: connected; pooled=true; database=neondb; role=accord_local_dev
DIRECT_URL: connected; pooled=false; database=neondb; role=accord_local_dev
```

The first URL-presence result conflicted with the later parse and successful
queries; its cause is unknown, so only the final shape checks and successful
connectivity checks establish current status. No URL values, passwords, or
connection strings were emitted.

The listed worktree changes were present before this connection-only task; they
were not reverted or attributed to this task. In particular, `.env.example`
was already modified at task start and has not been edited during this task.

### 14.5 Task brief and completion status

The acceptance checks and pre-execution critique are in
[briefs/neon-connection-setup.md](briefs/neon-connection-setup.md).

Status: **DONE** for local connection setup. The environment example already
satisfies the placeholder-only requirement; both ignored local URLs have
correct pooled/direct endpoints and passed read-only connectivity checks.

Files changed by this connection-setup session: this status record,
[NEXT_SESSION.md](NEXT_SESSION.md), and the connection setup brief.
`.env.example` was not changed because its required variable names and empty
placeholders were already present.

Outstanding:
- No outstanding blocker for the local connection setup.
- The CLI is not linked because its default organization was not confirmed;
  this does not block the already verified application URLs.
- No migration or Legacy integration removal was attempted.

### 13.5 Remaining steps and blockers

- Keep [../../.env.local](../../.env.local) local-only and uncommitted.
- The repo remains Legacy integration-backed at the application layer until each application migration stage is implemented and verified.

## 15. N2 schema translation status

Date: 2026-11-10
User approval: N2 schema translation/validation only; no migration execution.
Commit at start of N2: `9a99774e07bc86a0e82a1c1978891582ee34f5b1`.

### 15.1 Source schema availability

Command run:
```powershell
Get-ChildItem -LiteralPath 'docs\migration' -File | Select-Object -ExpandProperty Name
Test-Path -LiteralPath 'docs\migration\legacy-integration-schema.sql'
Get-ChildItem -LiteralPath 'legacy-integration\migrations' -File | Measure-Object
Get-Command legacy-integration -ErrorAction SilentlyContinue
Get-Command pg_dump -ErrorAction SilentlyContinue
```

Output:
```text
ARCHITECTURE.md
legacy-integration-schema.sql exists=False
migration_files=8
Legacy integration CLI not installed
pg_dump not installed
```

The only DB URL name found in `.env.local` was `DATABASE_URL`; no Legacy integration
source connection URL was found. Values were not printed. The existing eight
local migration files are not treated as a complete substitute for the live
schema, policies, functions, triggers, or production state.

Existing Legacy integration configuration:
- `legacy-integration/config.toml` exists, but its `project_id` is `"Kindred"`; this is a
  local project label, not a confirmed hosted Legacy integration project reference.
- No Legacy integration project is linked in this checkout.
- `npx --yes legacy-integration@latest projects list --output pretty` authenticated
  successfully, but the listed projects did not identify ACCORD. None was
  selected or accessed for schema export.
- The global `legacy-integration` command and standalone `pg_dump` are absent. `npx`
  can run the Legacy integration CLI without adding it to this project's manifest.

### 15.2 Export command limitation

The SQL Editor cannot run client-side `pg_dump` or write a schema file into this
repository. There is no single SQL Editor statement that generates a complete,
portable schema-only dump with all required DDL. An export must be produced
from an authorized local environment using the Legacy integration CLI or PostgreSQL
`pg_dump`, then supplied as `docs/migration/legacy-integration-schema.sql`.

The current Legacy integration CLI help was checked without connecting to a project:
```text
npx --yes legacy-integration@latest db dump --help
DESCRIPTION
  Dumps data or schemas from a database.
FLAGS
  --file, -f string              File path to save the dumped contents.
  --remote[=<ref|branch|url>]    Target a remote database: the linked project, or --remote=<ref|branch|url>.
  --schema, -s string            Comma separated list of schema to include.
PERMISSIONS
  May be required (with --remote, without --password):
    database_write
```

No Legacy integration dump command was executed. No project was linked, no connection
string was retrieved, and no Legacy integration or Neon database was modified. Because
the dump CLI may require `database_write`, the user should generate and provide
the export or explicitly approve a future remote export after confirming its
target and side effects.

CLI project-list output (project names and refs omitted because none matched
ACCORD):
```text
Cannot find project ref. Have you run legacy-integration link?
Fetching projects...
2 projects listed; no confirmed ACCORD project.
```

### 15.3 N2-1 brief and status

The task brief and pre-execution critique are in
[briefs/N2-1-schema-translation.md](briefs/N2-1-schema-translation.md).

Status: **BLOCKED** pending a complete, verified Legacy integration schema-only export.
No schema translation has been started. No missing auth, password, session, or
RLS behavior has been inferred.

Next action:
- User supplies `docs/migration/legacy-integration-schema.sql` (or an equivalent
  complete schema-only export), with provenance and a note on included schemas;
  then N2-1 can inventory and translate it.
- For the requested agent-run CLI export, the user must provide the confirmed
  ACCORD Legacy integration project ref or make that project visible to the authenticated
  CLI account. Do not select any of the currently visible projects.
- Check the remote dump command's permission/side-effect requirements before
  executing it; never run it with `--yes` or bypass a prompt.
- Keep migration execution and data changes out of N2.

## 16. Clean-start direction and N2-2 schema foundation

Date: 2026-11-10
User direction: proceed with a clean-start Neon migration; do not request or
reconnect to Legacy integration. Do not infer or claim transfer of historical records,
passwords, sessions, or missing schema objects.
Commit at start of this work: `9a99774e07bc86a0e82a1c1978891582ee34f5b1`.
No commit has been created for this work; all listed changes remain in the
worktree.

This direction supersedes the earlier N2-1 blocker wording in Section 15 that
asked the user to provide a Legacy integration schema export. The absence of that export
remains an evidence limitation, not a blocker to the explicitly approved
clean-start migration.

### 16.1 N2-2 implementation

Created:
- [../../db/migrations/0001_core.sql](../../db/migrations/0001_core.sql):
  initial Neon-native core schema with 13 application tables, transaction-local
  identity context, and core RLS policies.
- [../../db/rollback/0001_core.sql](../../db/rollback/0001_core.sql):
  manual destructive rollback; not run.
- [../../scripts/migrate-neon.mjs](../../scripts/migrate-neon.mjs):
  ordered/checksummed SQL migration runner, transactional advisory lock, and
  static `--check` mode.
- [../../lib/neon.ts](../../lib/neon.ts): runtime URL selection and
  `withUserContext` transaction helper.
- [../../tests/neon-db.test.ts](../../tests/neon-db.test.ts): three focused
  tests.

Also installed `@neon/auth` as preparation for the future auth stage. It is not
yet integrated, Neon Auth is not enabled, and Legacy integration auth remains active in
the application. `npm install` reported 63 vulnerabilities (49 moderate, 13
high, 1 critical); no audit remediation was attempted.
The same stage also added the `db:migrate` package script and changed the lock
file. The stage brief records the critique and execution results.

### 16.2 Verification evidence

Local PostgreSQL 18 validation:
- Applied `0001_core.sql` twice successfully.
- Confirmed 13 core tables exist and all 13 have RLS enabled.
- A two-user check confirmed each test user could read only its own profile and
  could not update another profile.
- The local test container was stopped and removed.

Repository checks run before the final documentation sync:
- `npm run db:migrate -- --check` — passed.
- `npx vitest run tests/neon-db.test.ts` — 3 tests passed.
- `npx tsc --noEmit` — passed.
- `git diff --check` — passed.

Neon validation branch: `br-little-night-bahla261`
- Read-only owner query returned `current_user=neondb_owner`,
  `can_create_in_public=true`, `public_table_count=0`.
- Read-only query as `accord_local_dev` returned `can_create_in_public=false`.
- The prior migration-runner attempt failed with
  `permission denied for schema public` and rolled back; no schema was applied
  to the validation or production branch.
- The validation endpoint `ep-twilight-cell-bao279w2` was suspended after the
  checks to avoid leaving its compute active. Restart it before future branch
  database checks.
- [../../.gitignore](../../.gitignore) ignores `.env.local`:
  `.gitignore:15:.env*.local .env.local`.

The runner now checks `has_schema_privilege(current_user, 'public', 'CREATE')`
before creating its ledger and gives a migration-owner configuration error.
The current local `DIRECT_URL` role is a runtime `accord_local_dev` role, not a
migration owner. Do not grant DDL privileges to the runtime role. The next
operator must configure a migration-owner URL that targets only the validation
branch before applying `0001_core.sql`.

### 16.3 Remaining scope and evidence limits

- The 13-table migration is only a core foundation. Feature schemas, RPC
  equivalents, triggers, and all 33 API routes remain to be migrated.
- Existing local schema SQL is incomplete and contradictory. Missing fields or
  tables must be derived from repository usage or recorded as unresolved, not
  guessed.
- No historical Legacy integration records, user accounts, passwords, sessions, or
  database objects have been transferred. No Legacy integration connection or export was
  requested or used.
- Neon Managed Better Auth, all route authorization changes, polling/SSE
  replacements, Stripe/Twilio paths, full tests, lint, and production build are
  outstanding.
- Production branch `br-holy-unit-bal8qapm` was not modified.

### 16.4 Current worktree and close-out

Files changed or added by this implementation are listed above plus
[../../.env.example](../../.env.example), whose comment now states that
`DIRECT_URL` must use a migration-capable role, [../../package.json](../../package.json),
and [../../package-lock.json](../../package-lock.json). Other pre-existing
worktree changes were preserved. `git rev-parse HEAD` still returns
`9a99774e07bc86a0e82a1c1978891582ee34f5b1`; no commit was made.

`npm run verify` remains undefined in `package.json`. Lint was not rerun in
this schema stage; the recorded baseline remains 855 errors and 16 warnings.

## 17. Neon schema validation and Auth integration checkpoint

This section supersedes earlier statements in this file that the Neon schema
had not been applied and that Neon Auth was not enabled.

### 17.1 Validation branch database

- Branch: `br-little-night-bahla261` (`migration-validation`), endpoint
  `ep-twilight-cell-bao279w2`; production branch
  `br-holy-unit-bal8qapm` was not modified.
- Applied `db/migrations/0001_core.sql` using the migration-owner credential
  against validation only.
- Read-only validation confirmed 13 core tables, all 13 with RLS enabled, one
  migration-ledger row with checksum
  `a3a93ba348dffdc75fb1c65f062c7d04ebf6ce3df7207b0b947615e510b4c191`, and
  the runtime role's lack of schema `CREATE` privilege.
- Two-user ownership isolation passed when connecting directly as
  `accord_local_dev`: each user saw only its own profile, and a cross-user
  update affected no rows. Temporary synthetic rows were removed.
- Production still has no application schema from this migration. No
  historical data was migrated.

### 17.2 Neon Auth changes and boundaries

- Neon Managed Auth is provisioned on the validation branch only. Email and
  password sign-in are enabled; email verification is configured as OTP and
  required at signup/sign-in. Shared SMTP remains configured.
- The ignored `.env.local` now contains `NEON_AUTH_BASE_URL` for the validation
  endpoint and a generated `NEON_AUTH_COOKIE_SECRET`. Values were not printed;
  `git check-ignore .env.local` returned `.env.local`.
- `.env.example` contains names-only placeholders for these two variables.
- Added the `@neon/auth/next` client, server singleton, same-origin
  `app/api/auth/[...path]` proxy, deterministic application user ID mapping,
  and profile API. The profile endpoint validates update bodies with Zod,
  rate-limits reads/updates, checks the server-side Auth session, and logs
  generic server errors. Existing auth pages now use Neon Auth; the
  verification page accepts an OTP. `proxy.ts` uses Neon Auth middleware and
  keeps the existing next-intl/security-header behavior.
- `DATABASE_URL` and `DIRECT_URL` in the local environment still target
  production. They were not changed or printed. Do not exercise `/api/me` or
  other DB-backed requests until these variables are verified as validation
  branch URLs using a least-privilege runtime role.
- Auth API smoke result from the production build:

```text
GET http://localhost:3101/api/auth/get-session
status=200; contentType=application/json; responseBytes=4
```

This only verifies an unauthenticated session lookup and same-origin proxy.
Signup, email delivery, OTP verification, reset, authenticated profile access,
and session lifecycle remain unverified; no test email was sent.

### 17.3 Verification evidence

Current repository HEAD:

```text
9a99774e07bc86a0e82a1c1978891582ee34f5b1
```

No commit was created. Commands and results:

```text
npx tsc --noEmit
exit code 0

npx vitest run
Test Files  8 passed (8)
Tests       21 passed (21)

npx eslint proxy.ts app/api/me/route.ts "app/[locale]/auth/sign-up/page.tsx" "app/[locale]/auth/reset-password/page.tsx" "app/[locale]/auth/verify-email/page.tsx"
exit code 0

npm run build
Compiled successfully; TypeScript passed; static generation completed;
production route list includes /api/auth/[...path] and /api/me.

GET http://localhost:3101/api/health
status=200; contentType=application/json

git check-ignore .env.local
.env.local
```

The dev-server API smoke attempt returned 404 for existing `/api/health` and
`/api/me`; the production build/start API checks returned 200. This discrepancy
is unresolved and should be retested after a clean dev-server startup.

`scripts/routes-audit.mjs` now recognizes Neon `auth.getSession()`, the
provider-managed Neon Auth and Inngest endpoints, and signed webhooks.
`npm run routes:audit` reports `route_files=35; issue_rows=1`; the remaining
finding is that the Stripe webhook has no explicit rate limit. Its Stripe
signature check is present, but that does not satisfy the project's rate-limit
requirement.

The full lint command now excludes generated `.next`, dependency, distribution,
and coverage artifacts via global ESLint ignores; no lint rules were disabled.
`npm run lint` still fails with `841 errors` and `11 warnings` in the
application/repository source. The targeted changed-file ESLint command passes.
`npm run i18n:audit` reports 61 locale files, 795 English keys, and
`high_severity=60`; non-English locales are missing 209-286 keys each. No
translation completeness work was attempted in this migration checkpoint.

### 17.4 Remaining scope and session close

- Legacy integration is still present in active application pages, API routes, service
  modules, configuration, and dependencies. No broad removal was done.
- Only the core 13-table foundation is on Neon. Feature schemas, all remaining
  route/query migrations, authorization parity, Stripe/Twilio validation and
  idempotency, realtime replacements, and regression tests remain.
- Full lint has not passed: `841 errors` and `11 warnings` remain after
  excluding generated artifacts. The targeted auth/profile lint passes.
- `npm run verify` is still not defined.
- `docs/implementation/NEXT_SESSION.md` now records the next scoped task and
  exact first commands. Local environment variables were not printed or
  committed.

## 18. Google OAuth application integration

### 18.1 Implemented application flow

- Added a reusable Google sign-in button to both localized sign-in and sign-up
  pages. It invokes Neon Auth's `signIn.social` for `google` and sends users
  back to `/{locale}/auth/callback`; the existing email flow remains intact.
- Added the localized callback page. It requires an authenticated Neon session,
  calls `GET /api/me` to create/synchronize the ACCORD profile, then routes to
  the dashboard. Session/profile failures return a localized generic error.
- Added the stage brief and critique at
  [G1-google-sign-in.md](briefs/G1-google-sign-in.md).

### 18.2 Provider and credential status

- Read-only Neon Auth inspection confirmed validation branch
  `br-little-night-bahla261` has Google configured as `shared`, with no custom
  client ID/secret. `allow_localhost=true`; trusted origins list is empty.
- Better Auth's documented default links an incoming social account to an
  existing account only when the provider confirms the email as verified.
  Neon branch config does not expose a per-provider account-linking override;
  actual Google account linking remains an end-to-end test requirement.
- Provider redirect URI for the current validation Auth URL is:
  `https://ep-twilight-cell-bao279w2.neonauth.c-8.eu-central-1.aws.neon.tech/neondb/auth/callback/google`.
- Local landing URL is `http://localhost:3000/en/auth/callback`. Neon Auth's
  localhost allowance means no trusted-domain mutation was required.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are assigned but empty in both
  `.env` and `.env.local`. Values were not read or printed. Google provider was
  not changed; no secret was sent to Neon.
- No real Google OAuth attempt was made. New-account registration, linking to
  an existing verified account, callback session persistence, `/api/me`, and
  protected access remain unverified. The custom Google Web Client is a hard
  prerequisite for the requested end-to-end acceptance.

### 18.3 Verification evidence

```text
npx tsc --noEmit
exit code 0

npx vitest run
Test Files  8 passed (8)
Tests       21 passed (21)

npx eslint 'app/[locale]/auth/sign-in/page.tsx' 'app/[locale]/auth/sign-up/page.tsx' 'app/[locale]/auth/callback/page.tsx' components/auth/google-sign-in-button.tsx
exit code 0

npm run build
Compiled successfully; TypeScript passed; static generation completed.
Production routes include /[locale]/auth/callback.

Locale key check for auth.login_button, auth.signing_in, auth.login_failed,
common.error, common.loading
missing keys: 0 of 61 locale files

git diff --check
exit code 0

git check-ignore .env.local
.env.local
```

The tests do not exercise a live OAuth provider. `npm run lint` still fails on
the previously recorded repository-wide baseline of 841 errors and 11
warnings. No commit was created. Historical Legacy integration data/auth migration and
the rest of the application migration remain incomplete.

## 19. Updated migration scope and profile API coverage

The latest user mandate supersedes the clean-start direction recorded in
Sections 16-18: historical Legacy integration data migration is required. No source
schema or data has been exported or migrated. Non-value checks found no
Legacy integration URL, service-role key, database URL, or anon key assignments in
`.env` or `.env.local`, and the Legacy integration CLI is unavailable. Do not infer the
source is empty or decommission its backups; obtain authorized source access
or a verified export before data migration.

Google credentials are confirmed nonempty and identical in `.env` and
`.env.local`; their values were not read or printed. Read-only Neon inspection
of `patient-wildflower-96726851` / `br-little-night-bahla261` still reports the
shared Google provider. A custom-provider update explicitly scoped to that
project and branch through the installed Neon CLI failed with `project not
found`; the operation did not change Neon Auth. The CLI account's access to
the ACCORD project is unresolved. The exact provider callback remains
`https://ep-twilight-cell-bao279w2.neonauth.c-8.eu-central-1.aws.neon.tech/neondb/auth/callback/google`.
No live OAuth flow was run, and production was not modified.

Added [briefs/N2-3-profile-api-tests.md](briefs/N2-3-profile-api-tests.md) and
`tests/integration/neon-profile.test.ts`. The tests cover unauthenticated
access, mapped profile reads, rejection of role updates, and mapped profile
updates. They mock Neon/Auth boundaries and do not replace branch-backed RLS
verification.

Verification for the profile API test stage:

```text
npx vitest run tests\integration\neon-profile.test.ts
Test Files  1 passed (1)
Tests       4 passed (4)

npx eslint tests\integration\neon-profile.test.ts app\api\me\route.ts
exit code 0

npx tsc --noEmit
exit code 0

git diff --check
exit code 0
```

The local `.env` and `.env.local` have empty `UPSTASH_REDIS_REST_URL` and
`UPSTASH_REDIS_REST_TOKEN` assignments. The existing shared rate limiter fails
closed in production without these values. Stripe webhook rate limiting was
not added because that would make webhook delivery return 503 in an
unconfigured production environment; verify the deployment's durable limiter
configuration or provide an approved alternative before enabling it.

The worktree remains uncommitted and contains pre-existing migration changes.
The complete Neon migration, historical data reconciliation, custom Google
provider setup, 33-route replacement, webhook parity, and production cutover
remain incomplete.

## 20. Stripe webhook rate limiting and verification refresh

Added [briefs/N2-4-stripe-webhook-rate-limit.md](briefs/N2-4-stripe-webhook-rate-limit.md).
The brief's critique required signature verification before limiting, a
generous limit for provider retries, and an explicit production configuration
blocker. Updated [app/api/webhooks/stripe/route.ts](../../app/api/webhooks/stripe/route.ts)
to call the shared durable limiter after signature verification at 300
requests per IP per minute. Removed a pre-existing unnecessary `any` cast on
the recorded Stripe event payload while touching the file.

Added [tests/integration/stripe-webhook-rate-limit.test.ts](../../tests/integration/stripe-webhook-rate-limit.test.ts):
it verifies a signed event denied by the limiter is not persisted, and an
invalid signature does not consume rate-limit quota.

Verification:

```text
npx vitest run
Test Files  10 passed (10)
Tests       27 passed (27)

npx vitest run tests\integration\stripe-webhook-rate-limit.test.ts
Test Files  1 passed (1)
Tests       2 passed (2)

npx tsc --noEmit
exit code 0

npx eslint app\api\webhooks\stripe\route.ts tests\integration\stripe-webhook-rate-limit.test.ts
exit code 0

npm run routes:audit
route_files=35; issue_rows=0

npm run build
exit code 0

git diff --check
exit code 0

npm run lint
exit code 1; 837 errors, 11 warnings
```

The test setup does not verify a live Upstash service or Stripe delivery.
Local Upstash URL/token assignments are empty. Since the shared rate limiter
fails closed, production Stripe deliveries will receive 503 after signature
verification until durable limiter configuration is established and tested.
At this checkpoint, webhook persistence was still Legacy integration-backed. Section 21
records the subsequent Neon webhook migration and its isolated-branch/test
evidence; live Stripe delivery and production Upstash availability remain
unverified.

The worktree is still uncommitted; no stage commit was created. Current HEAD
at verification time: `9a99774e07bc86a0e82a1c1978891582ee34f5b1`. The full
Legacy integration-to-Neon migration, historical data reconciliation, Google OAuth
end-to-end flow, route parity, full lint cleanup, and production cutover
remain incomplete.

## 21. Donation and campaign Neon slices; build failure follow-up

The donation API now uses Neon repositories for donation persistence,
application-user synchronization, and idempotency. Anonymous donations retain
an internal requester ID for ownership checks while keeping the public donor
`user_id` null. The donation client supplies an idempotency key, Stripe
PaymentIntent creation uses a stable Stripe idempotency key, and Stripe
creation failures are not represented as successful/queued payments.

The campaign API and listing/detail pages now use Neon-backed queries. Create
is moderator/admin-only, edits are scoped to the creator, and deletion
archives campaigns to preserve donation history. Campaign POST/PATCH use the
Neon idempotency ledger. Public donation counts are returned through a
security-definer aggregate that reveals only succeeded-donation counts.
Migration `0004_public_campaign_donation_count.sql` was applied only to
validation branch `br-little-night-bahla261`; its checksum is
`8ee0d85247e580e1e91daf90086c6ee2eed7e3f9559563e4d2f153171fb8ef01`.
The validation ledger now contains migrations 0001–0004, and
`accord_local_dev` has execute privilege on the aggregate. No active campaign
rows were present on that branch, so real-row campaign rendering is not
validated against live fixture data.

The follow-up to the supplied Vercel build failure separated Stripe helpers
from the legacy external-API/SMS module. The `/api/donations` import path no
longer eagerly initializes the Legacy integration admin client or requires
`LEGACY_INTEGRATION_SERVICE_ROLE_KEY` during Next.js route collection. The legacy admin
client factory now validates those credentials on first use, so other
Legacy integration-backed modules can also be statically collected without initializing
the admin client. This is a build fix, not Legacy integration removal; runtime admin
operations still require valid credentials, and other routes and integrations
still use Legacy integration.

Verification after these changes:

```text
npx vitest run tests\integration\campaigns.test.ts tests\integration\donations.test.ts tests\integration\stripe-webhook.test.ts
Test Files  3 passed (3)
Tests       24 passed (24)

npx tsc --noEmit
exit code 0

npx eslint app\api\campaigns\route.ts app\api\donations\route.ts lib\db\campaigns.ts lib\db\donations.ts lib\db\idempotency.ts lib\db\users.ts lib\auth\application-user.ts "app/[locale]/campaigns/page.tsx" "app/[locale]/campaigns/[slug]/page.tsx"
exit code 0

npm run db:migrate -- --check
Validated migrations 0001–0004; exit code 0

npm run build
exit code 0; /api/donations and /api/campaigns collected successfully
```

The route audit was updated to recognize the `getCurrentApplicationUser()`
Neon Auth guard used by the campaign and donation routes. This corrects two
static-analysis false positives; it does not weaken route checks.

Final verification refresh:

```text
npx vitest run
Test Files  11 passed (11)
Tests       46 passed (46)

npm run routes:audit
route_files=35; issue_rows=0

npm run build
exit code 0; Next.js page-data collection and route generation completed

npx tsc --noEmit
exit code 0

git diff --check
exit code 0
```

The Neon serverless client's deprecated `fetchConnectionCache` assignment was
removed; the final build no longer reports that warning. The
campaign/donation route tests use mocked Auth/Neon boundaries.
No live Stripe, OAuth, email, production limiter, or Legacy integration source-data
migration was exercised. The full migration, Legacy integration removal, historical
reconciliation, Google OAuth provider setup, all-route parity, project-wide
lint/i18n remediation, and production cutover remain incomplete.
