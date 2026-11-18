# N2-4: Rate-limit Stripe webhook events

## Task brief

Add a durable per-IP rate limit to the Stripe webhook, using the existing
`rateLimit` helper. Run it only after Stripe signature verification so
unsigned requests cannot consume the quota. Keep Stripe's retry behavior in
mind by using a generous limit and returning the helper's standard response.
Do not change webhook persistence or donation processing in this stage.

## Evidence

- `npm run routes:audit` identified only `app/api/webhooks/stripe/route.ts` as
  lacking a rate-limit call.
- The shared limiter uses Upstash in production and explicitly returns 503
  when its durable store is not configured or unavailable.
- Stripe signature verification occurs before database processing; the
  webhook also records event IDs to detect duplicate delivery.
- Local `.env` and `.env.local` contain empty Upstash values. Production
  deployment configuration has not been verified.

## Brief critique

- Limiting before signature verification allows arbitrary callers to exhaust
  the webhook quota. Verify the signed request first.
- The shared limiter keys by client IP, so use a generous 300 requests per
  minute to avoid suppressing normal Stripe delivery bursts.
- The change makes missing durable limiter configuration an observable 503
  in production, consistent with the shared helper's fail-closed contract.
  Configure and verify the deployment's limiter before release.
- This stage does not migrate Stripe data access from Legacy integration; webhook
  database parity remains an independent, incomplete migration task.

## Verification

Add a focused test proving a validly signed delivery is rejected when the
limiter denies it, and that webhook persistence is not attempted. Then run the
focused test, TypeScript, lint on touched files, route audit, and diff checks.
