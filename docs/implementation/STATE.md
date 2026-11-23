# Implementation State

## Gate review - 23 November 2026

- Diff and commit review: `7bd5a2d` rewrote vendor-specific documentation;
  `108c0c7` replaced managed auth with Better Auth and added migration 0021.
- Fresh test count: 36 files, 154 tests.
- `npm run db:whoami` is blocked because `EXPECTED_DB_USER` is not configured.
- Migration 0021 is unapplied.
- Better Auth is retained under D-8, pending dev migration and auth testing.
- No production or deployment action is permitted.
- ESLint config has no diff from `5817199`:
  `jsx-a11y/recommended` and the existing JSX hardcoded-text rule are enabled.
  `react/jsx-no-literals`, `@typescript-eslint/no-explicit-any`, and
  `ban-ts-comment` are not configured.
- Fresh lint: 0 errors, 2 warnings.
- Fresh vendor ban: 0 matches.
- Fresh TypeScript: passed.
- Fresh tests: 36 files, 154 tests.
- Fresh route audit: 21 routes, 0 issue rows.
- Build passed with build-only auth/database placeholders; it was not a live auth test.
- Dev database guard: passed on `br-little-night-bahla261` as
  `accord_local_dev`; public table count 43.
- Migration ledger through 0022 is present on the dev branch.
- Live auth smoke:
  sign-up, sign-in, sign-out, session reload, profile upsert, separate-user
  sessions, anonymous session, and tampered session passed.
- Password reset is not configured and was not treated as passing.
- Gate O2 database-independent checks:
  - `7bd5a2d` removed vendor-specific docs and guidance.
  - `108c0c7` replaced auth and added migration 0021.
  - Fresh test run: 36 files, 154 tests.
  - ESLint config has no diff from `5817199`; no rule was weakened.
  - Fresh lint: 0 errors, 2 warnings.

The repository is on the Neon hard-cut branch. Legacy features have been
deleted and will be rebuilt individually against Neon Postgres and Neon Auth.
See `docs/migration/DELETED.md` and `docs/migration/REBUILD_QUEUE.md`.
