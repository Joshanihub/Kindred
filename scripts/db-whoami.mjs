import fs from 'node:fs';
import { neon } from '@neondatabase/serverless';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line.trim());
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^"(.*)"$/, '$1');
  }
}

loadEnvFile('.env.local');

const url = process.env.DATABASE_URL;
const expected = process.env.EXPECTED_DB_USER;
if (!url || !expected) {
  console.error('Set DATABASE_URL and EXPECTED_DB_USER (for example accord_local_dev)');
  process.exit(2);
}

let hostname;
try {
  hostname = new URL(url).hostname;
} catch {
  console.error('DATABASE_URL is not a valid PostgreSQL URL');
  process.exit(2);
}

const endpoint = hostname.split('.')[0].replace(/-pooler$/, '');
const sql = neon(url);

try {
  const [who] = await sql`
    SELECT current_user AS role, current_database() AS db
  `;
  const [tables] = await sql`
    SELECT count(*)::int AS n
    FROM information_schema.tables
    WHERE table_schema = 'public'
  `;

  console.log(JSON.stringify({
    endpoint,
    role: who.role,
    database: who.db,
    publicTables: tables.n,
  }));

  if (who.role !== expected) {
    console.error(`REFUSING: connected as ${who.role}, expected ${expected}`);
    process.exit(1);
  }
  if (/owner|admin|super|bypass/i.test(who.role)) {
    console.error(`REFUSING: privileged runtime role ${who.role}`);
    process.exit(1);
  }
} catch (error) {
  console.error(`DATABASE_GUARD_FAILED: ${error instanceof Error ? error.message : 'unknown error'}`);
  process.exit(2);
}
