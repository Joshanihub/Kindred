# ACCORD Production Hardening Roadmap

## Phases & Deliverables

- **Phase 0: Triage (DAYS 1-2)** - IN PROGRESS
- **Phase 1: Security Refactor (DAYS 3-7)** - PENDING
- **Phase 2: Background Jobs (DAYS 8-11)** - PENDING
- **Phase 3: Resilience (DAYS 12-14)** - PENDING
- **Phase 4: Testing (DAYS 15-19)** - PENDING
- **Phase 5: Feature Flags (DAYS 20-21)** - PENDING
- **Phase 6: Launch Prep (DAYS 22-29)** - PENDING

## Current Blockers

1.  RLS Bypass (Critical)
2.  Serverless Timeouts (Critical)
3.  No Fallback on External API Failures (High)
4.  Zero Tests (High)

## Status Tracking

*Last Updated: Phase 0 Initialization*

| Phase | Status      | Key Completion Criteria                                       |
|-------|-------------|---------------------------------------------------------------|
| 0     | In Progress | All triage docs created and reviewed.                         |
| 1     | Pending     | All 46 API routes respect RLS. 0 `getServerLegacy integration` bypasses.|
| 2     | Pending     | Inngest configured. 7+ heavy operations queued.               |
| 3     | Pending     | Circuit breakers active for Stripe, Twilio, Mapbox.           |
| 4     | Pending     | 70%+ code coverage. Critical integration tests passing.       |
| 5     | Pending     | Feature flags table created. Tier 3+ wrapped.                 |
| 6     | Pending     | Monitoring deployed. Load test passed. MVP Launch ready.      |

## Risk Mitigation

-   **Rule 1:** Phase 1 (Security) is BLOCKING. Do not parallelize.
-   **Rule 2:** Test each phase on Staging before moving forward.
-   **Rule 3:** Database migrations must be done on a staging snapshot first.
-   **Rule 4:** API route refactoring must be monitored for client breakages.
-   **Rule 5:** Log all authentication/RLS metrics aggressively during Phase 1.
