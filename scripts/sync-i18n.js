const fs = require('fs');
const path = require('path');

// Move up one directory from 'scripts' to reach the project root
const ROOT_DIR = path.join(__dirname, '..');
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
    let data = {};
    try {
      data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {
      console.warn(`Error reading ${file}, starting fresh.`);
    }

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
