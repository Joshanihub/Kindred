| Operation | Current Location | Duration | Should Queue |
|-----------|------------------|----------|--------------|
| AI matching engine | api/supply-matching POST | 10-30s | YES |
| Bulk SMS dispatch | api/family-reunification/sms POST | 20-60s | YES |
| Generate crisis report | api/impact POST | 15-45s | YES |
| Encrypt medical data | api/medical POST | 5-10s | YES |
| Verify documents | api/verification POST | 8-20s | YES |
| ML forecasting | api/forecasts POST | 30-90s | YES |
| Export data to CSV | api/exports POST | 10-30s | YES |
| Sync external APIs | api/sync POST | 20-60s | YES |
