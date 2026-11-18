# =============================================================================
# ACCORD PRODUCTION LAUNCH CHECKLIST
# Run through EVERY item before deploying to production.
# =============================================================================

## ─── PHASE 1: SECRETS & ENVIRONMENT ─────────────────────────────────────────

### Required environment variables (verify all are set in Vercel/hosting dashboard):

# Core
- [ ] NEXT_PUBLIC_APP_URL          → must be HTTPS production URL
- [ ] NEXT_PUBLIC_LEGACY_INTEGRATION_URL     → production Legacy integration project URL
- [ ] NEXT_PUBLIC_LEGACY_INTEGRATION_PUBLISHABLE_KEY (or ANON KEY)
- [ ] LEGACY_INTEGRATION_SERVICE_ROLE_KEY    → kept server-side only, never exposed to browser

# Payments
- [ ] STRIPE_SECRET_KEY            → live key (sk_live_...)
- [ ] NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY → live publishable key (pk_live_...)
- [ ] STRIPE_WEBHOOK_SECRET        → from Stripe dashboard webhook endpoint

# SMS
- [ ] TWILIO_ACCOUNT_SID
- [ ] TWILIO_AUTH_TOKEN
- [ ] TWILIO_PHONE_NUMBER
- [ ] SMS_PROVIDER                 → "TWILIO" | "AFRICAS_TALKING" | "AWS_SNS"

# Mapping
- [ ] NEXT_PUBLIC_MAPBOX_TOKEN     → production Mapbox token with URL restriction

# Encryption
- [ ] ENCRYPTION_KEY               → 32-byte AES-256 key (never commit to git)

# Background Jobs
- [ ] INNGEST_SIGNING_KEY          → from Inngest dashboard
- [ ] INNGEST_EVENT_KEY            → from Inngest dashboard

## ─── PHASE 2: DATABASE ───────────────────────────────────────────────────────

- [ ] All migrations applied to production (legacy-integration db push --linked)
- [ ] RLS enabled on every table  (legacy-integration inspect db rls --linked)
- [ ] feature_flags table seeded with all flags disabled
- [ ] idempotency_keys table exists with proper TTL index
- [ ] Point-in-time recovery enabled on Legacy integration project
- [ ] Daily backup schedule confirmed

## ─── PHASE 3: SECURITY ───────────────────────────────────────────────────────

- [ ] No getServerLegacy integration() calls in any user-facing route (run grep check below)
- [ ] No hardcoded secrets in codebase (run git grep check)
- [ ] middleware.ts is live and applying HSTS, CSP, X-Frame-Options
- [ ] CORS locked to production domain only
- [ ] Rate limiting configured on all endpoints
- [ ] Stripe webhook signature verification active
- [ ] Admin routes protected with requireRole(['admin'])

# Verify no RLS bypasses:
#   grep -rn "getServerLegacy integration" app/api/

# Verify no secrets in code:
#   git log --all -p | grep -E "(sk_live|pk_live|password|secret)" | grep -v ".env"

## ─── PHASE 4: PERFORMANCE ────────────────────────────────────────────────────

- [ ] All heavy operations (AI matching, SMS blasts, reports) use Inngest jobs
- [ ] API routes respond in < 1s for p99 (test with k6 or wrk)
- [ ] Images are optimized or served from CDN
- [ ] Database queries use indexes (check pg_stat_user_indexes)
- [ ] No N+1 queries (audit with Legacy integration query insights)

## ─── PHASE 5: FEATURE FLAGS ─────────────────────────────────────────────────

- [ ] All Tier 3-8 features start at rollout_percentage = 0
- [ ] Tier 1-2 (crisis alerts, supply requests) are the only live features
- [ ] Feature flag dashboard accessible to admin users only
- [ ] Plan documented: 10% → 25% → 50% → 100% per tier

## ─── PHASE 6: MONITORING & OBSERVABILITY ─────────────────────────────────────

- [ ] Inngest dashboard connected and showing job history
- [ ] GET /api/health returns { circuitBreakers: { stripe: "CLOSED", ... } }
- [ ] Error alerting configured (e.g., Sentry, Datadog, or Legacy integration alerts)
- [ ] Circuit breaker OPEN states alert the on-call team
- [ ] Uptime monitoring active (e.g., BetterUptime, Checkly)

## ─── PHASE 7: FINAL CODE QUALITY ────────────────────────────────────────────

- [ ] npx tsc --noEmit passes with zero errors
- [ ] npx vitest run passes with zero failures
- [ ] No console.log() debugging statements left in production code
- [ ] All API routes use structured logger (lib/logger.ts), not raw console.*
- [ ] Error responses follow { error, code, statusCode, requestId } schema

## ─── ROLLBACK PLAN ───────────────────────────────────────────────────────────

- [ ] Previous deployment version noted (for instant rollback)
- [ ] Database migration rollback scripts tested on staging
- [ ] Feature flags all default to off (safe fallback)
- [ ] Incident response runbook shared with team

## ─── SIGN-OFF ────────────────────────────────────────────────────────────────

Confirmed by: ________________________
Date: ________________________________
Staging test URL: ____________________
Production URL: ______________________
