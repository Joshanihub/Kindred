# N2-5: Move Stripe webhook processing to Neon

## Task brief

Replace the Stripe webhook's Legacy integration service-role writes and RPC call with an
atomic Neon PostgreSQL operation. Preserve raw-body Stripe signature
verification and the post-verification durable rate limit. Persist event
payloads, handle supported donation events, and increment campaign totals once
only when a donation transitions into `succeeded`. Duplicate deliveries must
be acknowledged; database or unmatched-donation failures must return a retry-
eligible error and must not permanently mark an event complete.

## Evidence

- The route currently inserts into `stripe_webhook_events`, updates
  `donations`, and calls `increment_raised_amount` through Legacy integration.
- Neon validation has the core 13 tables plus its migration ledger; it has no
  `stripe_webhook_events` table or Stripe processor function.
- `donations` and `campaigns` already exist in `0001_core.sql`.
- Neon validation contains the `accord_local_dev` runtime role; its details
  and permissions must be checked before granting function execution.
- The previous rate-limit stage added tests, but these do not verify a real
  Upstash instance. Local environment inspection now reports values, while a
  live PING attempt has not yet succeeded.
- The Neon CLI's current profile cannot resolve ACCORD. The Neon platform
  tools do have project ADMIN access and show the isolated validation branch.

## Brief critique

- Inserting an event before separate donation writes can permanently swallow
  a webhook if later work fails. Put event claiming, donation changes, and
  campaign total updates in one database transaction.
- Event-ID deduplication alone does not prevent a second distinct success
  event from incrementing the campaign twice. Lock the donation and increment
  only on its transition into `succeeded`.
- Missing donation rows must stay retryable. Keep an unprocessed ledger entry
  with an error state and return a non-2xx response so Stripe retries.
- The database function is a privileged boundary. Use `SECURITY DEFINER`,
  fix `search_path`, revoke PUBLIC execution, and grant only the application
  runtime role. The runtime role must not receive direct write access to
  webhook ledger rows.
- This stage migrates the webhook path only. It does not claim that donation
  creation, historical records, production limiter configuration, or other
  Legacy integration features have moved.

## Verification

Cover success, duplicate event, invalid signature, rate limiting, missing
donation/retry, and database failure. Apply the checksummed migration only to
the isolated Neon validation branch, then verify the function's grants,
schema, transactional effects, and repeat behavior there. Do not modify the
production branch.
