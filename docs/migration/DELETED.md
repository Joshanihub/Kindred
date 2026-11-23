# Deleted Supabase-dependent features

Archive tag: `archive/supabase-features-2026-11-18`

The hard cut removed application features rather than converting or shimming
them. Old behavior is available only in the archive tag and git history.

## Deleted feature groups

| Feature | Routes/pages/modules/tests removed | Tables used |
|---|---|---|
| Admin and analytics | `app/[locale]/admin`, `app/api/admin`, `lib/admin-analytics`, admin tests | campaigns, moderation_flags, business_mentors, community_posts, analytics_metrics, ai_matches, admin_dashboards |
| Awareness | `app/[locale]/awareness` | awareness_updates |
| Dashboard | `app/[locale]/dashboard` | donations, community_memberships, safety_checkins |
| Legal aid | `app/[locale]/legal-aid`, `app/api/legal-aid`, `lib/knowledge-base` | legal_professionals, legal_cases, legal_resources |
| Livelihood | `app/[locale]/livelihood`, `app/api/livelihood` | business_profiles, equipment_lending_library, equipment_loans, microfinance_requests, business_mentors, mentorship_relationships |
| Maps and safe routes | `app/[locale]/maps`, `app/api/safe-routes` | safe_routes, checkpoint_data, danger_zone_reports |
| Mental health | `app/[locale]/mental-health`, `app/api/mental-health` | therapist_profiles, therapy_sessions, peer_support_groups, support_group_memberships |
| Mentors | `app/[locale]/mentor`, `app/[locale]/mentor/[id]`, mentor API/routes | mentors, mentor_expertise, mentor_languages, mentor_queue, mentor_availability_slots, mentor_escalations, mentor_messages |
| News | `app/[locale]/news`, `app/api/news` | news_articles |
| Organizations | `app/[locale]/organizations`, `app/api/organizations` | organizations, org_services, org_reviews |
| Resources | `app/[locale]/resources`, `app/api/resources` | legal_resources, user_profiles |
| Verification | `app/[locale]/verification`, `app/api/verification` | helper_badges, helper_verification, verification_badges, verification_votes |
| Aid centers | `app/api/aid-centers`, `lib/ngo-integration` | aid_centers, ngo_integrations, ngo_data_feeds |
| Emergency and crisis | emergency module, crisis detection, displacement tracking | emergency_mode_configs, emergency_message_queue, crisis_detections, regions, displacement_flow_tracking, displacement_predictions |
| Identity and sensitive features | biometric, blockchain, peer review, remittance, voice modules | biometric_profiles, biometric_verifications, blockchain_transactions, peer_reviews, remittance_transactions, voice_interactions |
| Forecasting | resource forecasting module | resource_forecasts, supply_matching, supply_providers |
| Tier dispatcher | `app/api/tiers` and tier tests | tier-only feature modules and provider integrations |
| Community post component | `components/community-post` | community_posts |

## Removed infrastructure

- `supabase/` configuration and migrations
- `lib/supabase*` and `utils/supabase*`
- `lib/test-rls.ts`
- generated database type file
- obsolete refactor and security verification scripts
- legacy route and tier tests
- direct `@supabase/ssr` and `@supabase/supabase-js` application packages
 - Neon Auth SDK was replaced with Better Auth backed by Neon Postgres

## Counts

- Hard-cut commit `1dc2a88`: 81 files changed, 14,137 deletions
- Navigation cleanup commit `1473e6a`: 13 files changed, 843 deletions
- Route count after cut: 21
- Test count after cut: 36 files and 154 tests
