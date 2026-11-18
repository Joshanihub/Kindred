# Rollback Procedures

## General Philosophy
If any deployment phase introduces a critical regression or >2% error rate in production, trigger the rollback immediately. Do not attempt to "hotfix forward" if the root cause is unclear.

## Phase 1 Rollback (Security Refactor)
If API routes break after removing `getServerLegacy integration`:
1. **Revert Application Code:** Revert to the old `lib/legacy-integration.ts` and `app/api/*/route.ts` from git.
2. **Deploy:** Redeploy to production.
3. **Database:** RLS policies remain in the DB. They are backwards compatible and will simply be ignored by the reverted Service Role Key usage.
4. **Debug:** Debug the RLS failure locally before a retry.
*Estimated Rollback Time: 10 minutes*

## Phase 2 Rollback (Background Jobs)
If Inngest handlers fail or queues back up:
1. **Revert Routing:** Revert API routes to execute synchronous logic instead of queueing to Inngest.
2. **Pause Queues:** Pause the Inngest workers in the dashboard.
*Estimated Rollback Time: 10 minutes*

## Phase 3 Rollback (External API Resilience)
If Circuit Breakers cause false positives (e.g., failing when services are up):
1. **Revert Circuit Breaker Wrapper:** Modify `lib/external-apis.ts` to bypass the circuit breaker execution block and call the provider directly.
2. **Clear Cache:** Clear any poisoned fallback caches.
*Estimated Rollback Time: 5 minutes*

## Phase 4 Rollback (Testing)
Testing is non-destructive to production data. If tests break the CI/CD pipeline, revert the testing commits to unblock hotfixes.

## Phase 5 Rollback (Feature Flags)
If a new feature flag causes instability:
1. **Disable Flag:** Immediately set `enabled: false` or `rollout_percentage: 0` in the `feature_flags` table via Legacy integration Dashboard or Admin panel.
2. No code deployment required.
*Estimated Rollback Time: 30 seconds*

## Phase 6 Rollback (Launch)
Follow standard infrastructure rollback procedures via Vercel instant rollback.
