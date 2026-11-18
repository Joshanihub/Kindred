# Supabase elimination worklist

Baseline captured on branch `neon-migration` from the Slice 0 audit and
compiler inventory. This file records source facts only; it is not a claim
that migration work is complete.

## Audit baseline

- Direct reference lines: 944
- Affected files: 103
- Disguise lines: 30
- Supabase-style chain lines: 322

The audit script is `scripts/supabase-audit.mjs`. Pattern unit tests are in
`tests/supabase-audit.test.ts`.

## Compiler removal inventory

A disposable worktree was created at `C:\Dev\Kindred-slice0-worktree`; both
direct application packages were uninstalled there and `npx tsc --noEmit` was
run. The union was 15 files / 59 TypeScript errors:

| File | TypeScript errors |
| --- | ---: |
| app/[locale]/dashboard/page.tsx | 4 |
| lib/admin-analytics.ts | 10 |
| lib/campaign-utils.ts | 2 |
| lib/displacement-tracking.ts | 3 |
| lib/peer-review.ts | 6 |
| lib/resource-forecasting.ts | 4 |
| lib/supabase.ts | 1 |
| lib/supabase/client.ts | 1 |
| lib/supabase/middleware.ts | 7 |
| lib/supabase/server.ts | 5 |
| lib/test-rls.ts | 1 |
| lib/verification-system.ts | 1 |
| utils/supabase/client.ts | 1 |
| utils/supabase/middleware.ts | 7 |
| utils/supabase/server.ts | 5 |
