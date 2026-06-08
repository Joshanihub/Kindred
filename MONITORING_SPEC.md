# Monitoring Specification

## Phase 1 Monitoring (During Refactoring)

Track these metrics **LIVE** via Vercel Analytics / custom dashboards during and immediately after Phase 1 deployment:

### Key Metrics
- **Error rate per API route:** Should stay `<0.5%`.
- **401 Unauthorized responses:** Should stay `~0`. A spike indicates the new `createServerClient()` is rejecting valid JWTs.
- **RLS policy violation attempts:** Should stay `0`.
- **Database query latency:** Should stay `<500ms`.
- **Client connection failures:** Should stay `~0`.

### Alert Thresholds
- **Error rate > 2%** ➔ Page on-call immediately (Prepare Phase 1 Rollback).
- **401 spike > 5x normal** ➔ Page on-call immediately.
- **Query latency > 2s** ➔ Investigate database indices or connection pooling.

### Dashboard Setup Guide
1. Enable Vercel Analytics for the project.
2. Ensure structured logging is capturing the `rlsEnforced` metadata in every API route.
3. Configure Log Drains (e.g., to Datadog or Sentry) to create an alerting monitor on `status: 401`.
