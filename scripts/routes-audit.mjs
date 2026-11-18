import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiDir = path.join(repoRoot, 'app', 'api');

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (entry.isFile() && entry.name === 'route.ts') {
      files.push(full);
    }
  }
  return files;
}

const routeFiles = walk(apiDir).sort();
const rows = [];
let issueCount = 0;

for (const file of routeFiles) {
  const text = fs.readFileSync(file, 'utf8');
  const rel = path.relative(repoRoot, file).replace(/\\/g, '/');
  const methodMatch = /\b(POST|PUT|PATCH|DELETE)\b/.test(text);
  const providerManaged = rel === 'app/api/auth/[...path]/route.ts'
    || rel === 'app/api/inngest/route.ts';
  const signedWebhook = rel.includes('/webhooks/')
    && /constructEvent\(|signature/i.test(text);
  const signedProviderWebhook = rel.includes('/family-reunification/sms/')
    && /x-twilio-signature|verifyTwilioSignature|timingSafeEqual/.test(text);
  const hasAuth = /requireUser\(|requireRole\(|getAuthenticatedServerClient\(|getCurrentApplicationUser\(|getAuth\(\)\.api\.getSession\(|getAuth\(\)\.getSession\(|auth\.getSession\(|auth\.getUser\(/.test(text);

  const auth = providerManaged ? 'provider' : signedWebhook || signedProviderWebhook ? 'signature' : hasAuth ? 'yes' : 'no';
  const zod = providerManaged || signedWebhook
    ? 'provider'
    : /safeParse\(|parseJson\(|z\.(object|string|array|enum|record)/.test(text) ? 'yes' : 'no';
  const rateLimit = providerManaged ? 'provider' : /rateLimit\(/.test(text) ? 'yes' : 'no';
  const adminGuard = signedWebhook
    ? 'signature'
    : /requireRole\(|allowedRoles|moderator|admin/.test(text) ? 'yes' : 'no';

  const issues = [];
  if (methodMatch && !hasAuth && !providerManaged && !signedWebhook && !signedProviderWebhook) issues.push('MUTATION WITHOUT AUTH');
  if (methodMatch && !providerManaged && !signedWebhook && !/safeParse\(|parseJson\(|z\./.test(text)) issues.push('NO ZOD');
  if (methodMatch && !providerManaged && !/rateLimit\(/.test(text)) issues.push('NO RATE LIMIT');
  if (rel.includes('/admin/') && !/requireRole\(|allowedRoles/.test(text)) issues.push('ADMIN ROUTE WITHOUT GUARD');
  if (rel.includes('/webhooks/') && !/Stripe-Signature|signature/.test(text)) issues.push('WEBHOOK WITHOUT SIGNATURE CHECK');

  if (issues.length) issueCount += 1;

  rows.push({
    route: rel,
    auth,
    zod,
    rateLimit,
    adminGuard,
    issues: issues.length ? issues.join('; ') : 'ok',
  });
}

console.log('ROUTES AUDIT');
console.log(`route_files=${routeFiles.length}; issue_rows=${issueCount}`);
console.table(rows);
