import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Move up one directory from 'scripts' to reach the project root
const ROOT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MESSAGES_DIR = path.join(ROOT_DIR, 'messages');
const EN_PATH = path.join(MESSAGES_DIR, 'en.json');

function syncTranslations() {
  if (!fs.existsSync(EN_PATH)) {
    console.error(`Error: en.json not found at ${EN_PATH}`);
    process.exit(1);
  }

  const enData = JSON.parse(fs.readFileSync(EN_PATH, 'utf8'));
  const files = fs.readdirSync(MESSAGES_DIR).filter(f => f.endsWith('.json') && f !== 'en.json');

  files.forEach(file => {
    const filePath = path.join(MESSAGES_DIR, file);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const merged = mergeObjects(enData, data);
    fs.writeFileSync(filePath, JSON.stringify(merged, null, 2), 'utf8');
    console.log(`Synced ${file}`);
  });
}

function mergeObjects(source, target) {
  const result = { ...target };
  
  Object.keys(source).forEach(key => {
    if (typeof source[key] === 'object' && source[key] !== null) {
      result[key] = mergeObjects(source[key], target[key] || {});
    } else if (target[key] === undefined) {
      result[key] = source[key];
    }
  });

  return result;
}

syncTranslations();
console.log('All translation files synchronized successfully.');
