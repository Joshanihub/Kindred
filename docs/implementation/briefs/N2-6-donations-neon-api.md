# N2-6: Move donations API reads and payment creation to Neon

## Task brief

Migrate `app/api/donations` from Legacy integration to Neon so donation creation writes
the same Neon tables consumed by the Stripe webhook, and donation reads use
authenticated ownership checks. Preserve campaign validation, Stripe
PaymentIntent creation, anonymous-donor behavior, rate limiting, Zod
validation, and stable response shape.

Implement a Neon-backed idempotency ledger scoped to application user,
endpoint, and client key. Hash the validated request body, reject reuse of a
key with a different body, replay completed responses, and derive Stripe's
idempotency key deterministically. Keep failed/pending operations retryable;
Stripe must not receive a synthetic successful PaymentIntent when unavailable.

## Brief critique

- The webhook cannot find events if donation creation still writes to
  Legacy integration. The two database paths must be brought onto the same Neon database.
- The previous idempotency helper queried Legacy integration, omitted request-body
  fingerprinting, and the route never saved its response. A new table and
  transaction-scoped repository operations are required.
- A Stripe PaymentIntent can be created before the donation insert fails.
  Stable Stripe idempotency keys let retries recover the same intent; do not
  return success-shaped fallback data.
- Donation ownership should be tied to the mapped ACCORD user unless the
  donation is explicitly anonymous. Admin-only and owner-only reads must be
  enforced in the SQL/RLS path, not only in the UI.
- Client components currently issue payment requests without a stable
  idempotency key; update the actual checkout caller and avoid logging payment
  responses or user data.

## Verification

Add route tests for authentication, validation, campaign-not-found,
successful creation, replay, key/body mismatch, database errors, and
owner-scoped reads. Apply the migration only to the isolated validation
branch. Verify RLS and role grants and exercise the real database
idempotency/ownership behavior with disposable fixtures.
