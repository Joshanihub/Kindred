import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const DISGUISE_PATTERN = /legacy[-_ ]integration/i;
export const SHIM_PATTERN =
  /\.(?:eq|neq|gt|gte|lt|lte|like|ilike|is)\(\s*['"`]|\.in\(\s*['"`]|\.single\(\)|\.maybeSingle\(\)|\.channel\(\)|\.rpc\(\s*['"`]|\.storage(?:\.|\b)/;
export const SUPABASE_REFERENCE_PATTERN = /supabase|@supabase\/|supabase\.co|supabase-js|NEXT_PUBLIC_SUPABASE|SUPABASE_/i;

const EXCLUDED_DIRECTORIES = new Set([
  '.git',
  'node_modules',
  '.next',
  'coverage',
  '.turbo',
  'dist',
  'build',
  '.agents',
]);

export function walkFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!EXCLUDED_DIRECTORIES.has(entry.name)) {
        files.push(...walkFiles(path.join(dir, entry.name)));
      }
      continue;
    }
    if (entry.isFile()) files.push(path.join(dir, entry.name));
  }
  return files;
}

export function classify(relativePath) {
  if (/^(package\.json|package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock)$/i.test(relativePath)) {
    return 'dependency';
  }
  if (/^(?:\.github|\.vercel|supabase)\//i.test(relativePath) ||
      /\.(?:toml|ya?ml|json)$/i.test(relativePath)) {
    return 'configuration';
  }
  if (/^docs\//i.test(relativePath) || /\.(?:md|mdx|txt)$/i.test(relativePath)) {
    return 'documentation';
  }
  if (/^(?:tests?|__tests__)\//i.test(relativePath) || /\.(?:test|spec)\.[^.]+$/i.test(relativePath)) {
    return 'test';
  }
  if (/^(?:app|components|hooks|lib|utils|inngest)\//i.test(relativePath)) {
    return 'source';
  }
  if (/^(?:scripts)\//i.test(relativePath)) {
    return 'script';
  }
  return 'other';
}

export function countMatches(text, pattern) {
  const matches = text.match(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`));
  return matches?.length ?? 0;
}

export function auditRepository(root = repoRoot) {
  const results = [];
  for (const file of walkFiles(root)) {
    const text = fs.readFileSync(file, 'utf8');
    const relativePath = path.relative(root, file).replace(/\\/g, '/');
    const allowed =
      relativePath === 'scripts/vendor-audit.mjs' ||
      relativePath === 'scripts/vendor-surface.mjs' ||
      relativePath === 'scripts/vendor-surface-patterns.mjs' ||
      relativePath === 'tests/vendor-audit.test.ts' ||
      relativePath.startsWith('docs/migration/') ||
      relativePath.startsWith('docs/audit/');
    if (allowed) continue;
    const referenceLines = text.split(/\r?\n/).filter((line) => SUPABASE_REFERENCE_PATTERN.test(line));
    const disguiseLines = text.split(/\r?\n/).filter((line) => DISGUISE_PATTERN.test(line));
    const shimLines = text.split(/\r?\n/).filter((line) => SHIM_PATTERN.test(line));

    if (referenceLines.length || disguiseLines.length || shimLines.length) {
      results.push({
        file: relativePath,
        class: classify(relativePath),
        references: referenceLines.length,
        disguise: disguiseLines.length,
        shim: shimLines.length,
      });
    }
  }

  return results.sort((left, right) => right.references - left.references || left.file.localeCompare(right.file));
}

function isMainModule() {
  return process.argv[1] &&
    path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  const ban = process.argv.includes('--ban');
  const rows = auditRepository();
  const totals = rows.reduce(
    (accumulator, row) => ({
      references: accumulator.references + row.references,
      disguise: accumulator.disguise + row.disguise,
      shim: accumulator.shim + row.shim,
      files: accumulator.files + 1,
    }),
    { references: 0, disguise: 0, shim: 0, files: 0 },
  );

  const classes = new Map();
  for (const row of rows) {
    classes.set(row.class, (classes.get(row.class) ?? 0) + 1);
  }

  console.log('SUPABASE ELIMINATION AUDIT');
  console.log(`reference_lines=${totals.references}; affected_files=${totals.files}; disguise_lines=${totals.disguise}; shim_lines=${totals.shim}`);
  console.log('CLASS TABLE');
  console.table([...classes.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([className, files]) => ({ class: className, files })));
  console.log('CODE FILE LIST');
  console.table(rows.filter((row) => row.class === 'source').map(({ file, references, disguise, shim }) => ({ file, references, disguise, shim })));
  console.log('ALL MATCHING FILES');
  console.table(rows.map(({ file, class: className, references, disguise, shim }) => ({ file, class: className, references, disguise, shim })));

  if (ban && (totals.references > 0 || totals.disguise > 0 || totals.shim > 0)) {
    console.error('Audit failed: direct references, disguises, or Supabase-style query chains remain.');
    process.exit(1);
  }
}
