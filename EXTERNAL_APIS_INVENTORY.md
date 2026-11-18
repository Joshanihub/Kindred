# External API Dependencies

| Service | Purpose | Status | Fallback Plan | Circuit Breaker |
|---------|---------|--------|--------------|-----------------|
| Legacy integration Auth | Identity | Live | Redis token cache | N/A (internal) |
| Stripe | Payments | Live | Queue for retry | TODO |
| Twilio | SMS/USSD | Live | Queue for retry | TODO |
| Mapbox | Routes/Maps | Live | Cache routes | TODO |
| GDACS | Crisis data | Live | Cache data | TODO |
| ReliefWeb | Crisis data | Live | Cache data | TODO |
| Google Cloud Speech | Voice | Live | Fallback to text | TODO |
| OpenAI | AI Matching | Live | Queue task | TODO |

*Note: This inventory will be continuously updated as circuit breakers are implemented in Phase 3.*
