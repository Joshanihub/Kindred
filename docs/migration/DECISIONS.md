# Migration decisions

## D-6: No historical data migration

Supabase has no real data. Accounts and passwords are not migrated. Users sign
up fresh in Neon Auth. The legacy project should be retained read-only until
the schema dump and row-count check are complete.

## D-3 refined: authorization

Postgres RLS uses `app.user_id` from `withUserContext` plus explicit
application checks. New tables require RLS migrations and rollback scripts,
and isolation tests must run as `accord_local_dev`, never the table owner.

## D-7: Launch scope

Do not port features that are not required for launch. Option A is the
recommended starting scope: preserve 12 present tables and 14 launch-core
tables, park the remaining sensitive or advanced features.

## D-8: Better Auth replacement

Owner approved the replacement of the managed Neon Auth SDK with Better Auth
using Neon Postgres. Approval is for the identity and session implementation;
it does not authorize applying migration `0021_better_auth.sql` or changing
production credentials.

The replacement is retained pending dev-branch migration and auth tests. It
is not considered production-ready until migration 0021 is applied to a
guarded dev branch, cookie and secret settings are reviewed, and session,
password-reset, role, and isolation tests pass.
