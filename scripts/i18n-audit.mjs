import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const messagesDir = path.join(repoRoot, 'messages');

function flattenObject(obj, prefix = '') {
  const out = [];
  for (const [key, value] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      out.push(...flattenObject(value, nextKey));
    } else {
      out.push(nextKey);
    }
  }
  return out;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

const localeFiles = fs.readdirSync(messagesDir)
  .filter((name) => name.endsWith('.json'))
  .sort();

const englishPath = path.join(messagesDir, 'en.json');
const englishData = readJson(englishPath);
const englishKeys = flattenObject(englishData);

const summary = [];
let highSeverity = 0;

for (const file of localeFiles) {
  const filePath = path.join(messagesDir, file);
  let data;
  try {
    data = readJson(filePath);
  } catch (error) {
    summary.push({ locale: file, valid: 'invalid-json', missing: 'UNKNOWN', placeholders: 'UNKNOWN', note: error.message });
    highSeverity += 1;
    continue;
  }

  const keys = flattenObject(data);
  const missing = englishKeys.filter((key) => !keys.includes(key));
  const placeholderMatches = JSON.stringify(data).match(/placeholder|TODO|TBD|example|FIXME|YOUR_|lorem/i)
    ? 'yes'
    : 'no';

  if (missing.length > 0) highSeverity += 1;

  summary.push({
    locale: file,
    valid: 'ok',
    missing: missing.length,
    placeholders: placeholderMatches,
    note: missing.length ? `${missing.length} missing` : 'complete',
  });
}

console.log('I18N AUDIT');
console.log(`locale_files=${localeFiles.length}; english_keys=${englishKeys.length}; high_severity=${highSeverity}`);
console.table(summary);
