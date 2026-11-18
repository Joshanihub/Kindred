# Slice 1b findings

Evidence-only analysis on `neon-migration`. No application code, migrations,
auth libraries, or production data were changed.

## Environment

`npm run db:whoami` exits 2 before connecting because `EXPECTED_DB_USER` is
not configured. This is the intended fail closed behavior. The configured
`DATABASE_URL` is not safe to treat as a dev/test role until the owner sets
`EXPECTED_DB_USER=accord_local_dev` and verifies the endpoint/role in
Neon.

## Surface

The expanded surface script now tests channel, realtime, remove-channel,
dynamic-table, and storage patterns. A direct scan found no `.channel()`,
`postgres_changes`, `removeChannel`, or storage use in application source.
The custom WebSocket manager in `lib/realtime.ts` is real realtime
functionality; the earlier 0-channel result was a false negative for custom
WebSocket and the narrow `.channel()` matcher, not proof that realtime did not
exist.

The Inngest `match-supplies` function directly reads Neon `supply_requests`,
`supply_offers`, and `supply_matches` and has no legacy RPC dependency.

Dynamic table hits found `lib/peer-review.ts` and `lib/test-rls.ts`; both
require manual review and are not a proof of dynamic storage.

## Baseline and lint

No `docs/migration/supabase-baseline.json` exists. The baseline exists only
in commit output and `docs/migration/WORKLIST.md`; a ratchet script is not
yet separate. The audit moved from 944/103/322 in Slice 0 to 963/109/323
after analysis tooling. The 19-line/6-file increase is tooling and documents,
not ported application code.

The ESLint config at `5817199` and `HEAD` has no diff. Full lint report:
301 files, 2 errors, 4 warnings. Rule totals:

- `react-hooks/exhaustive-deps`: 3 warnings
- `react-hooks/incompatible-library`: 1 warning
- `no-useless-escape`: 2 errors

## Contradictions

| Topic | Resolution |
|---|---|
| Realtime | Custom WebSocket manager exists; no Supabase channel/subscription matcher hit. Earlier 0 was too narrow. |
| Database | Local URL evidence is unconfirmed; 39-table read result is not an approved dev-branch parity result. |
| Route audit | Twilio SMS route verifies `x-twilio-signature`, fails closed, and is rate-limited. The auditor now recognizes it as signature auth. |
| Historical data | No migration needed; the blocker is removed. |
| Baseline | No baseline JSON file exists. Ratchet enforcement is not yet operational as a separate script. |
| Disguise | `.agents` is gitignored, so it must be excluded. 30-line count came from ignored tooling and should not count. |

## SMS route

`app/api/family-reunification/sms/route.ts` requires `TWILIO_AUTH_TOKEN`,
reads and validates payload fields, verifies `x-twilio-signature` with
HMAC/SHA-1 and timing-safe comparison, and rejects missing/invalid signatures.
It is rate limited. The route is a signed webhook and should remain a provider
boundary until a dedicated task ports or replaces it.

## Increment RPC

The legacy `increment_group_members` RPC has no SQL definition in the
tracked migrations; only the call and generated database type reference it.
Replacement should be a parameterized membership insert transaction followed
by `UPDATE community_groups SET member_count = member_count + 1`, guarded by
ownership and unique membership constraints.

## Owner decision required

No application port will proceed until the owner confirms option A, B, or C.
