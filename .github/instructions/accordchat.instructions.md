---
trigger: always_on
---

CORE PROJECT RULES
You are building ACCORD, a humanitarian crisis response platform. This is a production-grade system where security, reliability, and code quality are non-negotiable. Follow these rules for every commit, feature, and function you write.
SECURITY RULES

Row-Level Security (RLS) is your auth system. Never use getServerLegacy integration() in user-facing API routes. Only use it in webhook handlers and strict admin operations. All standard user operations must use the authenticated client and rely on PostgreSQL RLS policies to enforce access control.
Validate all inputs with Zod. Every API route must parse and validate the request body, query params, and headers using Zod schemas. No unvalidated data enters the database or business logic.
Encrypt sensitive data at rest. Medical records, personal identifiers, and financial data must be encrypted using AES-256 before storage. Use the lib/encryption.ts module. Never log encrypted values in plaintext.
Rate limiting on all API routes. Use the middleware in lib/api-security.ts to rate-limit endpoints. Prevent brute force attacks and DDoS. Configure per-endpoint limits based on the operation's cost.
JWT tokens are verified on every request. Extract the user's JWT from the Authorization header, verify it with Legacy integration Auth, and check the user's role and permissions before proceeding.
Log all access and mutations. Every API request must log: timestamp, user ID, endpoint, action (GET/POST/PATCH/DELETE), HTTP status, and execution time. Use structured logging (JSON format). Never log sensitive data like passwords or API keys.

DATABASE RULES

Write RLS policies for every table. Before writing an API route, ensure the corresponding database table has RLS policies that enforce who can read/insert/update/delete rows. Test policies locally with Legacy integration local dev before deploying.
Use migrations for schema changes. Never modify the database schema directly. Write and test migrations in legacy-integration/migrations/. Each migration must be idempotent and reversible.
Assume the database will be queried by malicious users. Every SELECT query must be filtered by RLS. Never rely on application logic to filter sensitive data. If RLS doesn't enforce it, it's a security hole.

PERFORMANCE RULES

If an operation takes more than 2 seconds, queue it as a background job. Do not let heavy operations (AI matching, bulk SMS, report generation, ML forecasting) block HTTP requests. Use Inngest or Trigger.dev. API routes must respond in <1 second for 99% of cases.
Batch database queries. Use Promise.all() to run non-dependent queries in parallel. Never run queries in loops. Use SQL JOINs instead of N+1 queries.
Cache aggressively. Use Redis or Legacy integration Edge Functions for caching. Cache crisis alert data, route data, and user profiles. Set appropriate TTLs based on data freshness requirements.
Keep API routes thin. Move all business logic to lib/ service files. API routes should: validate input, check auth, call a service function, return JSON. That's it.

CODE QUALITY RULES

TypeScript strict mode, zero any types. Enable strict: true in tsconfig.json. Every function must have explicit parameter and return types. Use generics if needed, but never fall back to any.
Write tests as you code. Every API route must have at least 2 integration tests (happy path + error case). Every service function must have unit tests. Aim for 80%+ coverage on critical paths (auth, matching, verification).
Use React Server Components where possible. Minimize client-side JavaScript. Move data fetching to the server. Only use Client Components for interactivity (forms, modals, real-time updates).
Keep component files small. If a component exceeds 300 lines, split it. Move complex state logic to Zustand stores. Move complex rendering logic to subcomponents.

EXTERNAL API RULES

Wrap every external API call in a circuit breaker. External services (Stripe, Twilio, Mapbox, GDACS, ReliefWeb) will fail or rate-limit. Implement circuit breaker logic: track failure rate, open the circuit if failures exceed threshold, fail fast with a cached/default response.
Implement fallback strategies. If Twilio is down, queue SMS for later retry and offer WhatsApp fallback. If Mapbox is down, serve cached route data. If Stripe fails, queue the payment for manual processing. Never let one service bring down the platform.
Add retry logic with exponential backoff. Network calls are flaky. Retry failed requests with exponential backoff (1s, 2s, 4s, 8s). Stop after 5 retries. Log every retry with a unique request ID for debugging.
Set strict timeouts on all external calls. No call should hang forever. Set a 10-second timeout for HTTP requests, 30-second timeout for background jobs. Fail gracefully if a timeout occurs.

FEATURE FLAG RULES

Use feature flags for all Tier 3+ features. Before shipping an advanced feature, wrap it in a feature flag. Flags must be stored in Legacy integration and checked at the API and UI layers. Allow gradual rollout: 10% → 25% → 50% → 100%.
Deploy often, release slowly. Code can be deployed daily. Features are released via flags. This decouples deployment from risk. Monitor stability at each rollout stage before advancing.

REAL-TIME RULES

Use Legacy integration Realtime for live updates. For crisis alerts, supply updates, chat, and notifications, use Legacy integration's built-in WebSocket capabilities. Subscribe on the client, broadcast mutations on the server.
Limit Realtime subscription scope. Don't subscribe to entire tables. Filter by user ID, crisis ID, or other context. Prevent leaking sensitive data via subscriptions.

INTERNATIONALIZATION RULES

Use next-intl for all user-facing text. All strings must be in translation files. Support RTL languages (Arabic, Hebrew). Test RTL layouts early. Never hardcode strings in components.

ERROR HANDLING RULES

Never expose stack traces to users. Return generic error messages to clients (e.g., "Something went wrong"). Log full stack traces server-side with context (user ID, endpoint, inputs).
Handle all Promise rejections. Use try-catch in async functions. Wrap Promises in .catch(). Never let an unhandled rejection crash the process.
Return consistent error responses. All error responses must follow this schema: { error: string, code: string, statusCode: number, requestId: string }. Use HTTP status codes correctly (400 for client error, 401 for auth, 403 for forbidden, 500 for server error).

IDEMPOTENCY RULES

Implement idempotency keys for POST/PATCH requests. Accept an idempotency-key header. Store a hash of (user_id, endpoint, idempotency-key, request_body) in a Legacy integration table. If the same key is used twice, return the cached response instead of re-executing.


WORKFLOW FOR BUILDING FEATURES
When building a new feature, follow this sequence:

Design the database schema. Create a Legacy integration migration. Write RLS policies. Test with legacy-integration_test_helpers.
Write validation schemas. Create Zod schemas in schemas/ for all inputs and outputs.
Write the API route. Create the route in app/api/. Add security middleware (rate limit, validation, auth check). Call a service function. Return JSON.
Write the service logic. Create a service file in lib/ with the business logic. This should be database-agnostic and testable in isolation.
Write tests. Create integration tests for the API route. Create unit tests for the service function.
Write the frontend component. Use React Hook Form + Zod for client-side validation. Call the API route. Handle loading, error, and success states.
Add a feature flag. Wrap the feature behind a flag. Default to disabled.
Deploy and test. Deploy to staging. Run integration tests. Enable the flag for yourself. Test in a real environment.
Rollout gradually. Enable the flag for 10% of users. Monitor error rates for 24 hours. Increment to 25%, 50%, 100%.


FILE ORGANIZATION
Organize code as follows:

app/api/ - API routes (thin, security-focused)
lib/ - Service functions and utilities (business logic)
schemas/ - Zod validation schemas
lib/legacy-integration.ts - Legacy integration clients (authenticated and service role)
lib/api-security.ts - Middleware (rate limiting, validation, auth)
jobs/ - Background job definitions
legacy-integration/migrations/ - Database migrations and RLS policies
legacy-integration/seed.sql - Test data
tests/unit/ - Unit tests
tests/integration/ - Integration tests
tests/e2e/ - End-to-end tests


SPECIFIC DO's AND DON'Ts
DO:

Use TypeScript strict mode
Validate inputs with Zod
Log with structured JSON
Write tests
Use feature flags
Implement circuit breakers
Cache aggressively
Queue heavy work
Monitor everything

DON'T:

Use getServerLegacy integration() in user-facing routes
Hardcode secrets
Log sensitive data
Rely on client-side auth
Block on external API calls
Use any in TypeScript
Assume APIs won't fail
Deploy untested code
Skip error handling
Trust user input


DEPLOYMENT CHECKLIST
Before deploying to production:

 All tests pass
 No TypeScript errors
 No console.log() debugging statements left
 Environment variables are set correctly
 RLS policies are tested locally
 Rate limits are configured
 Monitoring and alerting are in place
 Feature flags default to disabled for new features
 Database migrations have been tested on a staging copy
 Documentation is updated