#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const files = execFileSync(
  'git',
  ['ls-files', '-co', '--exclude-standard', '-z'],
  { maxBuffer: 1 << 28 },
).toString('utf8').split('\0').filter((file) =>
  /\.(?:t|j)sx?$/.test(file) && fs.existsSync(file),
);

const KINDS = {
  table: /(?<!storage|Buffer|Array)\.from\(\s*['"`]([\w.]+)['"`]/g,
  rpc: /\.rpc\(\s*['"`]([\w.]+)['"`]/g,
  channel: /\.channel\(\s*['"`]([^'"`]+)['"`]/g,
  bucket: /\.storage\s*\.from\(\s*['"`]([\w.-]+)['"`]/g,
};

const output = {
  table: new Map(),
  rpc: new Map(),
  channel: new Map(),
  bucket: new Map(),
};

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  for (const [kind, pattern] of Object.entries(KINDS)) {
    for (const match of source.matchAll(pattern)) {
      if (!output[kind].has(match[1])) output[kind].set(match[1], new Set());
      output[kind].get(match[1]).add(file);
    }
  }
}

for (const [kind, map] of Object.entries(output)) {
  console.log(`\n## ${kind} (${map.size})\n| Name | Files | Example files |\n|---|---|---|`);
  [...map.entries()].sort((left, right) => right[1].size - left[1].size)
    .forEach(([name, fileSet]) => {
      console.log(`| ${name} | ${fileSet.size} | ${[...fileSet].slice(0, 4).join(', ')} |`);
    });
}
