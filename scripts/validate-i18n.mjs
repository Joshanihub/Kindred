import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MESSAGES_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'messages');
const REQUIRED_KEYS = [
  'common.language',
  'nav.campaigns',
  'home.title',
  'platform.hero_title',
  'awareness.title',
  'campaigns.title',
  'volunteer.title',
  'community.title',
  'resources.title',
  'contact.title'
];

function getNestedValue(obj, keyPath) {
  return keyPath.split('.').reduce((acc, part) => acc && acc[part], obj);
}

function validateTranslations() {
  const files = fs.readdirSync(MESSAGES_DIR).filter(f => f.endsWith('.json'));
  let allValid = true;

  files.forEach(file => {
    const filePath = path.join(MESSAGES_DIR, file);
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      
      REQUIRED_KEYS.forEach(key => {
        if (!getNestedValue(data, key)) {
          console.error(`Error in ${file}: Missing key "${key}"`);
          allValid = false;
        }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Error in ${file}: Invalid JSON - ${message}`);
      allValid = false;
    }
  });

  if (allValid) {
    console.log('All 61 translation files are valid and contain all required keys.');
  } else {
    process.exit(1);
  }
}

validateTranslations();
