# N2-2: Neon schema and migration foundation

## Task brief

### Goal

Establish a repeatable, versioned Neon migration path and translate the locally
supported core schema without connecting to or requesting access to Legacy integration.
Keep the migration additive and do not apply it to the production Neon branch.

### Evidence and constraints

- The Neon project has one `production` default branch. Its `public` schema has
  no application tables, Neon Auth is not enabled, and the branch reports zero
  written data bytes.
- No complete Legacy integration schema export or local database backup has been found.
- `lib/database.schema.sql` is a local draft, not a verified live schema. It
  references Legacy integration Auth and contains a `NOT NULL` / `ON DELETE SET NULL`
  contradiction for creator IDs.
- The timestamped Legacy integration migrations and other local SQL files are incomplete
  and contain conflicting table definitions. This task will translate only the
  core tables that have direct local definitions and application usage. It will
  not claim that the whole application schema is complete.
- Application user IDs remain UUIDs. Neon Managed Better Auth IDs are mapped
  through a separate `auth_user_id` column; no password hashes, sessions, or
  historical user records are assumed transferable.

### Planned change

1. Add a direct-URL-only migration runner with ordered SQL files, checksums,
   transactional application, advisory locking, and a read-only `--check` mode.
2. Add the first Neon-native core schema migration, replacing Legacy integration-specific
   identity references with application-owned IDs and transaction-local
   identity context for RLS.
3. Add focused tests and scripts without removing any Legacy integration client or
   changing authentication or application query behavior in this stage.
4. Record the evidence gaps and exact next stage in `STATE.md` and
   `NEXT_SESSION.md`.

### Acceptance checks

```powershell
npm run db:migrate -- --check
npx vitest run tests/neon-db.test.ts
npx tsc --noEmit
```

The migration must contain no `auth.users` or `auth.uid()` references. The
runner's check mode must not require or print a database URL. No migration is
applied to the production branch during this task.

## Brief critique before implementation

- **Risk:** Local schema artifacts disagree, so promoting all of them at once
  would silently choose unsupported columns and constraints. The scope is
  therefore limited to the primary core schema; crisis, relief, mentor, and
  other feature schemas remain explicitly outstanding.
- **Risk:** Enabling RLS without a verified request identity context could deny
  legitimate access or create a false sense of protection. The migration will
  establish the server-controlled transaction context and core ownership
  policies, but the application must not switch to the new database until the
  Neon auth and repository stages are complete.
- **Risk:** A rollback necessarily drops schema objects and their data. No
  rollback is run automatically; any rollback against a populated database
  requires explicit operator approval.
- **Acceptance adjustment:** This stage can prove migration ordering, checksum
  handling, static Neon-only SQL, and TypeScript compatibility. It cannot prove
  production behavior or recover missing Legacy integration data.

## Execution results

- Applied the migration twice to an ephemeral local PostgreSQL 18 instance.
  Both applications succeeded; 13 tables were present and all 13 had RLS
  enabled.
- A two-user ownership check confirmed that each user could see only their own
  profile and could not update the other user's profile.
- `npm run db:migrate -- --check`: passed; one migration validated.
- `npx vitest run tests/neon-db.test.ts`: passed, 1 file / 3 tests.
- `npx tsc --noEmit`: passed.
- `git diff --check`: passed.
- Attempted to apply through the configured Neon migration connection on the
  isolated validation branch. It failed before schema creation with
  `permission denied for schema public`; the migration transaction rolled
  back. No application schema was applied to the validation or production
  branch.
- Read-only Neon permission checks confirmed `accord_local_dev` lacks
  `CREATE` on `public`, while `neondb_owner` has it. The runner now checks this
  permission before creating its migration ledger and explains that a
  migration-owner URL is required. The runtime role was not granted DDL.
- No Legacy integration connection or schema export was requested or used. The production
  Neon branch was not changed.

Status: **PARTIAL**. The local schema and runner are verified, but application
to the Neon validation branch is blocked until a migration-owner URL targeting
that branch is configured. No claim is made that this is the complete
application schema or that historical records were migrated.
