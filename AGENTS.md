# ACCORD Agent Instructions

- Use Neon Postgres and Neon Auth only.
- Keep API routes thin and use parameterized SQL in `lib/db`.
- Enforce authorization in application code and Postgres RLS.
- Validate inputs and rate-limit mutations.
- Never use compatibility query builders or hidden legacy fallbacks.
- Run vendor ban, TypeScript, tests, lint, and build before commits.
