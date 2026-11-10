# N2-1: Supabase schema translation brief

Date: 2026-11-10
Scope: inspect and translate the existing ACCORD Supabase schema into a
reviewable Neon schema artifact. Do not apply migrations or modify databases.

## Acceptance checks

1. Establish whether a complete, provenance-identified Supabase schema dump is
   present at `docs/migration/supabase-schema.sql`.
2. Do not substitute application code, prior discovery notes, or only local
   migration files for the live schema dump.
3. If the dump exists, inventory tables, columns, defaults, constraints,
   indexes, sequences, functions, triggers, grants, extensions, and RLS
   policies before preparing a translation.
4. Document every source object and its Neon/auth/authorization mapping;
   preserve unknown or unsupported behavior as an explicit blocker.
5. Do not assume Supabase Auth passwords or sessions can be transferred.
6. Do not execute DDL, migrations, data changes, or any destructive operation.
7. Record commands and outputs in `docs/implementation/STATE.md`, and update
   `NEXT_SESSION.md` with the next safe action.

## Critique before execution

The existing architecture record explicitly says the live schema and RLS
semantics are unknown. Repository migrations may be incomplete or differ from
the deployed Supabase database, so translating them as if they were the source
of truth could silently omit production objects or data protections. A full
schema export requires a database-side dump; SQL Editor is not a general
`pg_dump` shell. If the dump is absent, stop schema translation and request a
verified export rather than inventing DDL or claiming completeness.

## Result

Blocked: `docs/migration/supabase-schema.sql` is absent, only eight local
Supabase migration files are available, and no Supabase source URL is configured
in the local environment. The local project label does not identify a hosted
project, and the authenticated CLI's visible projects did not identify ACCORD.
No project was selected and no schema translation or database operation was
performed. A complete schema-only export with provenance, or the confirmed
ACCORD Supabase project reference and suitable CLI access, is required to
continue.
