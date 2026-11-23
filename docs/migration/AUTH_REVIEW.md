# Better Auth review

Status: implementation added, dev migration and live auth tests blocked.

## Configuration

- Package: `better-auth@1.7.25`.
- Database: PostgreSQL via `pg@8.23.1` and `DATABASE_URL`.
- Client: `better-auth/react`, base URL `/api/auth`.
- Server: `better-auth` with `nextCookies()` and email/password enabled.
- Base URL: `BETTER_AUTH_URL`.
- Secret: `BETTER_AUTH_SECRET`, validated at least 32 characters.
- Migration: `db/migrations/0021_better_auth.sql`.
- Rollback: `db/rollback/0021_better_auth.sql`.

The implementation currently does not configure anonymous sign-in, passkeys,
two-factor authentication, organisation plugins, magic links, phone sign-in,
or an external OAuth provider. Those plugins require separate implementation
and testing.

## Sessions and cookies

Cookie flags are not customized in application code; the current configuration
inherits Better Auth defaults. Before production use, verify:

- `httpOnly`
- `secure`
- `sameSite`
- cookie name and domain
- session expiry and refresh behavior

The server stores the auth database in Neon using the configured pool.

## Email

No custom email provider is configured by this implementation. Password reset
and verification delivery therefore remain unverified until the provider and
templates are configured.

## Roles

Application authorization currently reads the server-controlled `users.role`
column in existing profile code. A user must not be able to update role fields
through profile endpoints. Migration 0021 creates auth tables only; application
role and RLS policy ownership still require explicit review.

## Migration 0021

Creates:

- `public.user`
- `public.session`
- `public.account`
- `public.verification`

Adds indexes for session, account, and verification lookup and enables RLS on
all four tables. Migration 0021 is unapplied. It must be applied only to a
guarded dev branch before auth tests.

## Removed managed auth setup

No runtime code remains for:

- `NEON_AUTH_BASE_URL`
- `NEON_AUTH_COOKIE_SECRET`
- `@neon/auth`
- `/api/auth/[...path]` Neon handler

Vercel Preview/Production variables must be reviewed before cutover.

## Gate review

- Better Auth package: `better-auth@1.7.25`.
- Configured plugins in application code: `nextCookies()` and email/password.
- Anonymous sign-in, passkeys, two-factor, organisation, magic-link, phone,
  and OAuth plugins are not configured yet.
- `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `DATABASE_URL` are required
  at runtime and build-time for route collection.
- A build using build-only placeholder values passes; this is not auth validation.
- Migration 0021 is not applied to any branch.

## Validation branch evidence

- Validation branch: `br-little-night-bahla261`.
- Runtime role: `accord_local_dev`.
- Public table count after migration: 43.
- Migration ledger includes migrations 0001 through 0022.
- Migration 0021 created the Better Auth tables.
- Migration 0022 corrected the schema column names to Better Auth's camelCase
  schema and granted the runtime role explicit DML access with RLS policies.
- Live sign-up passed.
- Live sign-in passed.
- Live session reload passed.
- Live sign-out passed with a matching Origin header.
- Anonymous session lookup rejected no-cookie and tampered cookie sessions.
- Two separate sign-ups returned two distinct sessions.
- `/api/me` profile upsert and reload passed against the runtime role.
- Password reset returned 400 because no `sendResetPassword` provider is
  configured.
- No admin route remains after the hard cut, so an admin-route denial test
  has no route to exercise.
