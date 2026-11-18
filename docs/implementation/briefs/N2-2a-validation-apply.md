# N2-2a: Apply core schema to the isolated Neon validation branch

## Task brief

### Goal

Apply the existing checksummed core migration to `migration-validation` only,
then verify the database state through independent read-only queries. Do not
change the production branch, Legacy integration configuration, or application schema.

### Verified preconditions

- The direct URL in ignored `.env.local` targets production
  (`ep-divine-meadow-baucitju`); it must not be used without an in-memory
  endpoint override.
- The project API identifies `ep-twilight-cell-bao279w2` as the compute for
  validation branch `br-little-night-bahla261`.
- A read-only connection test using the supplied owner credentials and the
  validation endpoint succeeded for database `neondb`, role `neondb_owner`,
  with `CREATE` privilege on `public`.
- No env file was changed and no schema mutation has yet been performed in
  this task.

### Planned execution

1. Re-read the migration checksum with `npm run db:migrate -- --check`.
2. Load the ignored direct URL in memory, require the known production host,
   replace only the hostname with the verified validation endpoint, then run
   the existing migration runner. Never print or persist the URL.
3. Use independent read-only Neon queries to verify the migration ledger,
   exactly 13 application tables, RLS enabled for every table, and expected
   ownership policies.
4. Run focused tests, TypeScript, and whitespace checks; update project status
   and next-session docs with observed results.

### Acceptance checks

- The exact validation endpoint is used and the branch is
  `br-little-night-bahla261`.
- `0001_core.sql` is recorded once with the current checksum.
- Exactly 13 core application tables exist; each has RLS enabled.
- Ownership policies are present and a runtime role cannot write the schema.
- Production remains unchanged.
- No credential values appear in output or are written by this task.

## Brief critique before implementation

- **Branch-target risk:** A valid owner credential alone does not establish a
  safe target. The execution wrapper will assert the configured production
  hostname before substituting the exact validation hostname; if either differs,
  it must abort before connecting.
- **Privilege risk:** The owner credential is more powerful than runtime
  credentials. It is used only for the existing migration runner against the
  validation endpoint, never copied into files or used for application
  requests.
- **Verification risk:** A successful migration command does not prove RLS
  shape or ownership. Separate catalog queries will verify tables, policies,
  and role privileges after commit.
- **Scope limitation:** This verifies only the initial 13-table foundation.
  It does not imply the complete ACCORD schema or application migration is
  complete.
