# Gate O2 environment inventory

## Required

| Variable | Purpose |
|---|---|
| DATABASE_URL | Pooled Neon runtime connection |
| DIRECT_URL | Direct Neon migration connection |
| BETTER_AUTH_SECRET | Better Auth signing secret, at least 32 characters |
| NEXT_PUBLIC_APP_URL | Absolute application origin |

`DATABASE_URL_MIGRATE` is listed for migration tooling, but the current
`scripts/migrate-neon.mjs` implementation reads `DIRECT_URL`. It must be
aligned before migration runs.

`EXPECTED_DB_USER` is required by `scripts/db-whoami.mjs` and should be
`accord_local_dev` for guarded integration tests.

## Optional or provider-specific

| Variable | Purpose |
|---|---|
| BETTER_AUTH_URL | Public Better Auth base URL |
| NEXT_PUBLIC_WS_URL | Custom realtime WebSocket URL |
| NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN | Mapbox public token placeholder |
| NEXT_PUBLIC_MAPBOX_TOKEN | Mapbox public token read by `lib/external-apis.ts` |
| STRIPE_SECRET_KEY | Stripe server API |
| NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY | Stripe browser API |
| STRIPE_WEBHOOK_SECRET | Stripe webhook signature |
| UPSTASH_REDIS_REST_URL | Durable rate limiter |
| UPSTASH_REDIS_REST_TOKEN | Durable rate limiter |
| MEDICAL_RECORDS_ENCRYPTION_KEY | Medical field encryption |
| SMS_PROVIDER | SMS provider selection |
| TWILIO_ACCOUNT_SID | Twilio |
| TWILIO_AUTH_TOKEN | Twilio |
| TWILIO_PHONE_NUMBER | Twilio |
| AFRICAS_TALKING_API_KEY | Africa's Talking |
| AFRICAS_TALKING_USERNAME | Africa's Talking |
| AFRICAS_TALKING_SENDER_ID | Africa's Talking |
| SPEECH_TO_TEXT_PROVIDER | Speech provider |
| TEXT_TO_SPEECH_PROVIDER | Text-to-speech provider |
| GOOGLE_CLOUD_API_KEY | Google speech/provider API |
| AZURE_SPEECH_KEY | Azure speech |
| AZURE_SPEECH_REGION | Azure speech |
| NEWS_API_KEY | News provider |
| TWITTER_BEARER_TOKEN | Social/news provider |
| EXCHANGE_RATE_API_KEY | Exchange-rate provider |
| WISE_API_KEY | Remittance provider |
| MPESA_API_KEY | Mobile-money provider |
| POLYGON_RPC_URL | Blockchain provider, parked |
| POLYGON_PRIVATE_KEY | Blockchain provider, parked |
| POLYGON_DONATION_CONTRACT_ADDRESS | Blockchain provider, parked |
| STELLAR_SECRET_KEY | Stellar provider, parked |
| STELLAR_HORIZON_URL | Stellar provider, parked |
| RELIEFWEB_APPNAME | Crisis data provider |
| GDACS_RSS_URL | Crisis data provider |
| GOOGLE_CLIENT_ID | OAuth provider credential |
| GOOGLE_CLIENT_SECRET | OAuth provider credential |
| INNGEST_EVENT_KEY | Inngest |
| INNGEST_SIGNING_KEY | Inngest |
| OPENAI_API_KEY | Translation provider |
| SKILLOS_API_KEY | Skill provider |
| VERCEL_TOKEN | Deployment tooling |
| VERCEL_OIDC_TOKEN | Deployment tooling |

## Obsolete managed-auth variables

Remove these from Preview/Production after Better Auth cutover:

- `NEON_AUTH_BASE_URL`
- `NEON_AUTH_COOKIE_SECRET`
