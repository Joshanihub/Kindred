# ACCORD

ACCORD is a humanitarian crisis response platform built with Next.js and Neon Postgres.

## Development

```bash
npm install
npm run dev
```

Use `DATABASE_URL` and `DIRECT_URL` for Neon Postgres. Neon Auth environment variables are required for authentication.

## Validation

```bash
npm run vendor:ban
npx tsc --noEmit
npm test -- --run
npm run build
```
