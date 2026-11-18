# Neon connection setup brief

Date: 2026-11-10
Scope: configure and verify the ACCORD application's local Neon connection only.

## Objective

Use the existing project conventions to configure the pooled Neon runtime URL
as `DATABASE_URL` and the direct Neon URL as `DIRECT_URL`. Keep both values in
the ignored `.env.local` file. Do not change Legacy integration behavior, database
objects, or data.

## Acceptance checks

1. Confirm the selected Neon organization and project are explicitly identified
   as ACCORD before accessing connection credentials.
2. Keep `.env.example` limited to variable names and empty values; it already
   contains `DATABASE_URL=` and `DIRECT_URL=`.
3. Keep credentials only in `.env.local` or an approved secret manager, and
   verify `git check-ignore -v .env.local`.
4. Verify the runtime URL is pooled (Neon hostname contains `-pooler`) and the
   direct URL is not pooled. Do not print either URL.
5. Test a read-only `SELECT current_database(), current_user` over the runtime
   URL and, separately, over the direct URL. Print only the database and role.
6. Make no schema, migration, authentication, Legacy integration, or data changes.

## Critique before execution

The initial environment check appeared to conflict with the prior state record,
so no credential should be retrieved or changed until the local values and
target are rechecked. The Neon project display name is generic and the CLI
default organization is not confirmed for ACCORD. The safer path is to avoid
selecting that CLI organization, read the ignored local URLs without displaying
them, and compare their endpoint hosts against the project endpoint already
recorded in STATE.md. Proceed with read-only connectivity checks only if both
URLs match those recorded endpoints and have the expected pooled/direct
configuration.

## Result

Complete. The local URLs match the previously recorded ACCORD runtime and
direct endpoints; the runtime URL is pooled and the direct URL is not. Both
passed the read-only connectivity query. Credentials were neither retrieved
nor written by this task, and no Neon or Legacy integration database objects or data
were modified.
