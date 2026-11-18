# 🔧 Security Implementation Guide

## Quick Start

### Step 1: Copy Environment Variables
```bash
# From .env.example, add these to your .env.local
cp .env.example .env.local

# Edit .env.local and fill in:
NEXT_PUBLIC_LEGACY_INTEGRATION_URL=https://your-project.legacy-integration.co
NEXT_PUBLIC_LEGACY_INTEGRATION_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
LEGACY_INTEGRATION_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

### Step 2: Deploy Security SQL to Legacy integration

1. Go to Legacy integration Dashboard → SQL Editor
2. Create new query and copy content from `lib/security-hardening.sql`
3. Run the query
4. Verify success (should see "completed successfully" messages)

### Step 3: Verify Environment Validation

```bash
# This will validate env vars and crash if any are missing
npm run build

# Check that build succeeds without errors
```

### Step 4: Deploy to Production

```bash
git add .
git commit -m "Security: Add environment validation, error logging, and RLS policies"
git push
# Deploy via Vercel/your hosting
```

---

## Files Created/Modified

### New Files (All security features)
- ✅ `lib/env.ts` - Environment validation
- ✅ `lib/error-logger.ts` - Centralized error logging
- ✅ `middleware.ts` - Security headers
- ✅ `lib/security-hardening.sql` - Database policies
- ✅ `SECURITY.md` - Documentation

### Modified Files (Error logging updates)
- ✅ `lib/legacy-integration.ts` - Remove fallbacks, use env validation
- ✅ `lib/api-security.ts` - Use error-logger
- ✅ `components/error-boundary.tsx` - Hide stack traces in prod
- ✅ `app/api/donations/route.ts` - Error logging
- ✅ `app/api/campaigns/route.ts` - Error logging
- ✅ `app/api/volunteer/route.ts` - Error logging
- ✅ `app/api/news/route.ts` - Error logging
- ✅ `app/api/awareness-updates/route.ts` - Error logging

### Remaining API Routes (Need manual update to use errorLogger)
The following files still use `console.error()` and should be updated:
```
app/api/livelihood/route.ts
app/api/crisis-alerts/route.ts
app/api/impact/route.ts
app/api/legal-aid/route.ts
app/api/aid-centers/route.ts
app/api/community/route.ts
app/api/family-reunification/route.ts
app/api/family-reunification/sms/route.ts
app/api/mentor/route.ts
app/api/medical/route.ts
app/api/mentor-scheduling/route.ts
app/api/mentor/messages/route.ts
app/api/mental-health/route.ts
app/api/webhooks/stripe/route.ts
app/api/safe-routes/route.ts
app/api/tiers/route.ts
app/api/verification/route.ts
app/api/supply-matching/route.ts
app/api/organizations/route.ts
app/api/translations/route.ts
app/api/skills/route.ts
app/api/supply-chain/route.ts
```

**To update these:** Replace all instances of:
```typescript
console.error('Error message:', error)
```
with:
```typescript
errorLogger.logServerError(error, { endpoint: 'route-name', method: 'POST' })
```

---

## Verification Checklist

### Local Development
- [ ] `npm install` completes
- [ ] `npm run build` succeeds
- [ ] No secrets in build output
- [ ] App starts with `npm run dev`
- [ ] Error messages are generic (not stack traces)

### Staging/Production
- [ ] All environment variables set
- [ ] SQL script executed in Legacy integration
- [ ] Build succeeds: `npm run build`
- [ ] App deploys successfully
- [ ] Test a donation flow end-to-end
- [ ] Check browser security headers with curl:
```bash
curl -I https://your-app.com
# Look for these headers:
# Strict-Transport-Security
# Content-Security-Policy
# X-Frame-Options
# X-Content-Type-Options
```

### Database Security
Run these in Legacy integration SQL editor to verify:

```sql
-- 1. Check RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND rowsecurity = FALSE;
-- Should return: (no rows = all good)

-- 2. Check policies are in place
SELECT COUNT(*) as policy_count FROM pg_policies WHERE schemaname = 'public';
-- Should be > 50

-- 3. Check audit table exists
SELECT EXISTS (SELECT 1 FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'audit_logs');
-- Should return: true

-- 4. Test RLS by selecting as different users
-- (This is advanced - check Legacy integration docs)
```

---

## Common Issues & Solutions

### Issue: "NEXT_PUBLIC_LEGACY_INTEGRATION_URL is not configured"
**Solution:** Add to `.env.local`:
```bash
NEXT_PUBLIC_LEGACY_INTEGRATION_URL=https://your-project.legacy-integration.co
```

### Issue: "LEGACY_INTEGRATION_SERVICE_ROLE_KEY is not configured"
**Solution:** Add to `.env.local` (server-side only, never expose):
```bash
LEGACY_INTEGRATION_SERVICE_ROLE_KEY=your-service-role-key
```

### Issue: Build fails with validation error
**Solution:** Run `env | grep LEGACY_INTEGRATION` to see what's set locally, or check `.env.local`

### Issue: "Too many requests" errors
**Solution:** This is intentional - rate limiting is working. Configure via:
- `lib/api-security.ts` - `rateLimit()` calls
- Upstash Redis (or dev fallback in-memory)

### Issue: Can't see other users' profiles
**Solution:** This is correct - RLS is enforcing privacy. Users can only see their own data + public profiles (with display_name set)

### Issue: Donations not saving
**Solution:** Verify:
1. Legacy integration connection working
2. User authenticated
3. Campaign exists and is active
4. RLS policy allows insert (should auto)
5. Check `audit_logs` table for errors

---

## Monitoring & Maintenance

### Weekly
- [ ] Check `audit_logs` table for patterns
- [ ] Monitor error rates in production
- [ ] Review failed transactions

### Monthly
- [ ] Update dependencies: `npm outdated`
- [ ] Review security advisories: `npm audit`
- [ ] Check Legacy integration notifications
- [ ] Rotate sensitive tokens if needed

### Quarterly
- [ ] Security audit of RLS policies
- [ ] Review and update CSP headers
- [ ] Test backup/restore process
- [ ] Load test rate limiting

---

## Testing

### Test Environment Validation
```bash
# Should fail (missing LEGACY_INTEGRATION_URL)
NEXT_PUBLIC_LEGACY_INTEGRATION_URL="" npm run build

# Should succeed (all vars present)
npm run build
```

### Test Error Logging
```bash
# Start dev server
npm run dev

# Trigger an error in any API endpoint
# Check terminal - should see sanitized error message
# Should NOT see: database URLs, full stack traces, API keys
```

### Test RLS Policies
```bash
# Use Legacy integration dashboard to test
# Set auth.uid() to different users
# Verify permissions work correctly
```

### Test Security Headers
```bash
# In development
curl -I http://localhost:3000
# Should see CSP header

# In production
curl -I https://your-app.com
# Should see all security headers including HSTS
```

---

## SQL Command Reference

### Check which tables have RLS enabled
```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';
```

### Enable RLS on a table
```sql
ALTER TABLE public.your_table ENABLE ROW LEVEL SECURITY;
```

### Create a basic RLS policy
```sql
CREATE POLICY "users_read_own" ON public.your_table
  FOR SELECT
  USING (auth.uid() = user_id);
```

### View all policies
```sql
SELECT schemaname, tablename, policyname, permissive, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename;
```

### Delete a policy
```sql
DROP POLICY "policy_name" ON public.table_name;
```

### Check audit logs
```sql
SELECT * FROM public.audit_logs
ORDER BY created_at DESC
LIMIT 100;
```

---

## Rollback Plan

If something goes wrong:

### Disable a policy (temporary)
```sql
ALTER POLICY "policy_name" ON public.table_name DISABLE;
```

### Disable all RLS (emergency only)
```sql
ALTER TABLE public.table_name DISABLE ROW LEVEL SECURITY;
```

### Restore from backup
```bash
# Via Legacy integration dashboard:
# - Go to Database → Backups
# - Select the backup
# - Click Restore
```

---

## Next Steps

1. **Deploy this code** to staging first
2. **Test thoroughly** before production
3. **Monitor logs** closely in first week
4. **Gather feedback** from team
5. **Update policies** as needed

---

## Questions?

Refer to:
- `SECURITY.md` - Full documentation
- `lib/security-hardening.sql` - All SQL policies
- `lib/env.ts` - Environment validation logic
- `lib/error-logger.ts` - Error handling logic
- `middleware.ts` - Security headers

---

**Version:** 1.0
**Date:** 2026-05-16
**Status:** Ready for Production
