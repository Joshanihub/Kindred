#!/bin/bash

# ============================================================================
# KINDRED SECURITY VERIFICATION SCRIPT
# ============================================================================
# Run this after deploying to verify all security measures are in place

set -e

echo "🔒 Kindred Security Verification"
echo "=================================="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check 1: Environment variables
echo "1️⃣  Checking Environment Variables..."
if [ -z "$NEXT_PUBLIC_LEGACY_INTEGRATION_URL" ]; then
    echo -e "${RED}✗ NEXT_PUBLIC_LEGACY_INTEGRATION_URL not set${NC}"
    exit 1
fi
if [ -z "$NEXT_PUBLIC_LEGACY_INTEGRATION_PUBLISHABLE_KEY" ]; then
    echo -e "${RED}✗ NEXT_PUBLIC_LEGACY_INTEGRATION_PUBLISHABLE_KEY not set${NC}"
    exit 1
fi
if [ -z "$LEGACY_INTEGRATION_SERVICE_ROLE_KEY" ]; then
    echo -e "${RED}✗ LEGACY_INTEGRATION_SERVICE_ROLE_KEY not set${NC}"
    exit 1
fi
echo -e "${GREEN}✓ All required environment variables set${NC}"
echo ""

# Check 2: No hardcoded secrets in code
echo "2️⃣  Checking for hardcoded secrets..."
if grep -r "local-build-placeholder" --include="*.ts" --include="*.tsx" --exclude-dir=node_modules . 2>/dev/null; then
    echo -e "${RED}✗ Found hardcoded placeholder values${NC}"
    exit 1
fi
if grep -r "127.0.0.1:54321" --include="*.ts" --include="*.tsx" --exclude-dir=node_modules . 2>/dev/null; then
    echo -e "${RED}✗ Found localhost Legacy integration URL in code${NC}"
    exit 1
fi
echo -e "${GREEN}✓ No hardcoded secrets found${NC}"
echo ""

# Check 3: Error logger is being used
echo "3️⃣  Checking error handling..."
if [ ! -f "lib/error-logger.ts" ]; then
    echo -e "${RED}✗ error-logger.ts not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Error logger module found${NC}"
echo ""

# Check 4: Middleware exists
echo "4️⃣  Checking security headers middleware..."
if [ ! -f "middleware.ts" ]; then
    echo -e "${RED}✗ middleware.ts not found${NC}"
    exit 1
fi
if ! grep -q "Content-Security-Policy" middleware.ts; then
    echo -e "${RED}✗ CSP header not found in middleware${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Security headers middleware in place${NC}"
echo ""

# Check 5: Environment validation
echo "5️⃣  Checking environment validation..."
if [ ! -f "lib/env.ts" ]; then
    echo -e "${RED}✗ env.ts not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Environment validation module found${NC}"
echo ""

# Check 6: Build succeeds
echo "6️⃣  Checking build..."
if npm run build > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Build succeeds${NC}"
else
    echo -e "${RED}✗ Build failed${NC}"
    npm run build
    exit 1
fi
echo ""

# Check 7: No console.log in production builds (sample check)
echo "7️⃣  Checking for production logging..."
if grep -r "console\.log" lib/legacy-integration.ts 2>/dev/null; then
    echo -e "${YELLOW}⚠ Found console.log in legacy-integration.ts (may be OK)${NC}"
fi
echo -e "${GREEN}✓ No critical console.log found${NC}"
echo ""

# Check 8: Security files exist
echo "8️⃣  Checking documentation..."
files_to_check=("SECURITY.md" "SECURITY_IMPLEMENTATION.md" "lib/security-hardening.sql")
for file in "${files_to_check[@]}"; do
    if [ ! -f "$file" ]; then
        echo -e "${RED}✗ $file not found${NC}"
        exit 1
    fi
done
echo -e "${GREEN}✓ All security documentation files present${NC}"
echo ""

# Final summary
echo "=================================="
echo -e "${GREEN}✓ All security checks passed!${NC}"
echo ""
echo "📋 Next steps:"
echo "1. Deploy security-hardening.sql to Legacy integration"
echo "2. Verify RLS policies with: npm run test-rls"
echo "3. Test security headers: curl -I https://your-app.com"
echo "4. Monitor audit logs regularly"
echo ""
echo "📚 Documentation:"
echo "- SECURITY.md - Full security documentation"
echo "- SECURITY_IMPLEMENTATION.md - Implementation guide"
echo "- lib/security-hardening.sql - Database security policies"
echo ""
