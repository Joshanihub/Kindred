# Neon rebuild queue

Rebuild deleted features one at a time. Read old behaviour from the archive tag,
not old client code.

| Priority | Feature | Legacy tables | Neon work |
|---:|---|---|---|
| 1 | Crisis alerts | crisis_alerts, crisis_detections | migration, RLS, route, page, tests |
| 2 | Donations | donations, campaigns, causes | migration/RLS, Stripe webhook, rollback-only live isolation test verified |
| 3 | Supply hub | supply_requests, supply_offers, supply_matches | complete existing Neon routes and tests |
| 4 | Family safety | safety_checkins, family_connections, missing_persons | Neon migration and signed SMS route review |
| 5 | Dashboard | users, donations, volunteer, community | server APIs and explicit profile context |
| 6 | Admin moderation | moderation_flags, community_posts, users | role checks and moderation repository |
| 7 | Community | community_groups, community_memberships, community_posts | Neon repository and membership transaction |
| 8 | Campaigns | campaigns, causes, beneficiary impact | existing Neon route then page rebuild |
| 9 | Awareness updates | awareness_updates | page and public read RLS |
| 10 | Legal aid | legal_professionals, legal_cases, legal_resources | public directory/resources v1; case intake remains gated on retention review |

Sensitive or advanced features remain parked until a privacy and security
design is approved.

Legal Aid v1 uses only `legal_professionals` and `legal_resources` from
migration `0023_legal_aid_public_resources.sql`. `legal_cases`, case narratives,
and attachments are intentionally not created until legal counsel defines
retention and legal-hold rules.
