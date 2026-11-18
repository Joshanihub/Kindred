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
