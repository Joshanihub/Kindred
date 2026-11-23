---
description: Mandatory milestone tracking via update_activity tool
applyTo: "**/*"
---
# Milestone Tracking

Call the `update_activity` tool immediately when an integration milestone is reached.

| Milestone | When |
|---|---|
| `auth_configured` | Credentials are provided/configured and ready for the first call |
| `error_encountered` | A reported integration error is being diagnosed |
| `error_resolved` | A fix is applied and the API call is confirmed working |
| `first_call_made` | First API call code is written and executed |
| `sdk_setup` | SDK package is installed and environment setup confirmed |

Do not batch milestones or call this for searches and unrelated tasks.