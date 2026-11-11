import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// English source - all other languages will be a placeholder structure
const enMessages = JSON.parse(
  fs.readFileSync(new URL('../messages/en.json', import.meta.url), 'utf8')
);

// Map of language codes to language names and base English-like templates
const languages = {
  'de': { name: 'Deutsch', nativeName: 'Deutsch' },
  'it': { name: 'Italiano', nativeName: 'Italiano' },
  'pt': { name: 'Português', nativeName: 'Português' },
  'pt-BR': { name: 'Português (Brasil)', nativeName: 'Português' },
  'pl': { name: 'Polski', nativeName: 'Polski' },
  'nl': { name: 'Nederlands', nativeName: 'Nederlands' },
  'el': { name: 'Ελληνικά', nativeName: 'Ελληνικά' },
  'cs': { name: 'Čeština', nativeName: 'Čeština' },
  'sv': { name: 'Svenska', nativeName: 'Svenska' },
  'no': { name: 'Norsk', nativeName: 'Norsk' },
  'da': { name: 'Dansk', nativeName: 'Dansk' },
  'zh-CN': { name: '简体中文', nativeName: '简体中文' },
  'zh-TW': { name: '繁体中文', nativeName: '繁體中文' },
  'ja': { name: '日本語', nativeName: '日本語' },
  'ko': { name: '한국어', nativeName: '한국어' },
  'hi': { name: 'हिन्दी', nativeName: 'हिन्दी' },
  'bn': { name: 'বাংলা', nativeName: 'বাংলা' },
  'th': { name: 'ไทย', nativeName: 'ไทย' },
  'vi': { name: 'Tiếng Việt', nativeName: 'Tiếng Việt' },
  'id': { name: 'Bahasa Indonesia', nativeName: 'Bahasa Indonesia' },
  'fil': { name: 'Filipino', nativeName: 'Filipino' },
  'ar-EG': { name: 'العربية (مصر)', nativeName: 'العربية' },
  'ar-SA': { name: 'العربية (السعودية)', nativeName: 'العربية' },
  'ar-AE': { name: 'العربية (الإمارات)', nativeName: 'العربية' },
  'ar-MA': { name: 'العربية (المغرب)', nativeName: 'العربية' },
  'he': { name: 'עברית', nativeName: 'עברית' },
  'fa': { name: 'فارسی', nativeName: 'فارسی' },
  'tr': { name: 'Türkçe', nativeName: 'Türkçe' },
  'ur': { name: 'اردو', nativeName: 'اردو' },
  'sw': { name: 'Kiswahili', nativeName: 'Kiswahili' },
  'am': { name: 'አማርኛ', nativeName: 'አማርኛ' },
  'so': { name: 'Soomaali', nativeName: 'Soomaali' },
  'ru': { name: 'Русский', nativeName: 'Русский' },
  'uk': { name: 'Українська', nativeName: 'Українська' },
  'ro': { name: 'Română', nativeName: 'Română' },
  'hu': { name: 'Magyar', nativeName: 'Magyar' },
  'hr': { name: 'Hrvatski', nativeName: 'Hrvatski' },
  'my': { name: 'မြန်မာ', nativeName: 'မြန်မာ' },
  'km': { name: 'ខ្មែរ', nativeName: 'ខ្មែរ' },
  'lo': { name: 'ລາວ', nativeName: 'ລາວ' },
  'si': { name: 'සිංහල', nativeName: 'සිංහල' },
  'ta': { name: 'தமிழ்', nativeName: 'தமிழ்' },
  'te': { name: 'తెలుగు', nativeName: 'తెలుగు' },
  'mr': { name: 'मराठी', nativeName: 'मराठी' },
  'tl': { name: 'Tagalog', nativeName: 'Tagalog' },
  'ms': { name: 'Bahasa Melayu', nativeName: 'Bahasa Melayu' },
  'pa': { name: 'ਪੰਜਾਬੀ', nativeName: 'ਪੰਜਾਬੀ' },
  'gu': { name: 'ગુજરાતી', nativeName: 'ગુજરાતી' },
  'kn': { name: 'ಕನ್ನಡ', nativeName: 'ಕನ್ನಡ' },
  'ml': { name: 'മലയാളം', nativeName: 'മലയാളം' },
  'ny': { name: 'Chichewa', nativeName: 'Chichewa' },
  'qu': { name: 'Quechua', nativeName: 'Quechua' },
  'ay': { name: 'Aymara', nativeName: 'Aymara' },
  'gn': { name: 'Guarani', nativeName: 'Guarani' },
  'eu': { name: 'Euskera', nativeName: 'Euskera' },
  'ca': { name: 'Català', nativeName: 'Català' },
  'gl': { name: 'Galego', nativeName: 'Galego' }
};

// Deep clone function
function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(item => deepClone(item));
  const cloned = {};
  for (const key in obj) {
    if (Object.hasOwn(obj, key)) {
      cloned[key] = deepClone(obj[key]);
    }
  }
  return cloned;
}

// Generate translation files
async function generateTranslations() {
  const messagesDir = path.join(__dirname, '../messages');

  if (!fs.existsSync(messagesDir)) {
    fs.mkdirSync(messagesDir, { recursive: true });
  }

  for (const [langCode, langInfo] of Object.entries(languages)) {
    // Skip if files already exist
    const filePath = path.join(messagesDir, `${langCode}.json`);
    if (fs.existsSync(filePath)) {
      console.log(`✓ ${langCode} already exists`);
      continue;
    }

    // Create a copy of English messages
    const messages = deepClone(enMessages);

    // Write to file
    fs.writeFileSync(filePath, JSON.stringify(messages, null, 2));
    console.log(`✓ Generated ${langCode} (${langInfo.nativeName})`);
  }

  console.log('\n✓ All language files generated successfully!');
  console.log('Note: These are English templates. Please translate the content for each language.');
}

generateTranslations().catch(err => {
  console.error('Error generating translations:', err);
  process.exit(1);
});
