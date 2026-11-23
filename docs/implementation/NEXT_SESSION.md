# Next Session

## 23 November 2026 gate review

Configure a Neon dev branch and `accord_local_dev`, set
`EXPECTED_DB_USER`, `DATABASE_URL`, `DIRECT_URL`, and
`DATABASE_URL_MIGRATE`, then rerun `npm run db:whoami`.

Do not apply migration 0021 until the guard passes. Do not touch Production.
After dev migration, test sign-up, sign-in, sign-out, session reload,
password reset, role denial, and two-user isolation.

Start feature rebuild work only after the vendor ban, TypeScript, tests,
lint, build, and route audit pass. The first rebuild should use
`docs/migration/REBUILD_QUEUE.md`.
