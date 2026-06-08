import { locales } from '../i18n';

// Full map of all locales supported
export const LANGUAGES: Record<string, { name: string, region: string, dir: 'ltr' | 'rtl' }> = {
  // European Languages
  en: { name: 'English', region: 'US', dir: 'ltr' },
  es: { name: 'Español', region: 'ES', dir: 'ltr' },
  fr: { name: 'Français', region: 'FR', dir: 'ltr' },
  de: { name: 'Deutsch', region: 'DE', dir: 'ltr' },
  it: { name: 'Italiano', region: 'IT', dir: 'ltr' },
  pt: { name: 'Português', region: 'PT', dir: 'ltr' },
  pl: { name: 'Polski', region: 'PL', dir: 'ltr' },
  nl: { name: 'Nederlands', region: 'NL', dir: 'ltr' },
  el: { name: 'Ελληνικά', region: 'GR', dir: 'ltr' },
  cs: { name: 'Čeština', region: 'CZ', dir: 'ltr' },
  sv: { name: 'Svenska', region: 'SE', dir: 'ltr' },
  no: { name: 'Norsk', region: 'NO', dir: 'ltr' },
  da: { name: 'Dansk', region: 'DK', dir: 'ltr' },

  // Asian Languages
  'zh-CN': { name: '简体中文', region: 'CN', dir: 'ltr' },
  'zh-TW': { name: '繁體中文', region: 'TW', dir: 'ltr' },
  ja: { name: '日本語', region: 'JP', dir: 'ltr' },
  ko: { name: '한국어', region: 'KR', dir: 'ltr' },
  hi: { name: 'हिन्दी', region: 'IN', dir: 'ltr' },
  bn: { name: 'বাংলা', region: 'BD', dir: 'ltr' },
  th: { name: 'ไทย', region: 'TH', dir: 'ltr' },
  vi: { name: 'Tiếng Việt', region: 'VN', dir: 'ltr' },
  id: { name: 'Bahasa Indonesia', region: 'ID', dir: 'ltr' },
  fil: { name: 'Filipino', region: 'PH', dir: 'ltr' },

  // Middle Eastern & African
  ar: { name: 'العربية', region: 'SA', dir: 'rtl' },
  'ar-EG': { name: 'العربية (مصر)', region: 'EG', dir: 'rtl' },
  'ar-SA': { name: 'العربية (السعودية)', region: 'SA', dir: 'rtl' },
  'ar-AE': { name: 'العربية (الإمارات)', region: 'AE', dir: 'rtl' },
  'ar-MA': { name: 'العربية (المغرب)', region: 'MA', dir: 'rtl' },
  he: { name: 'עברית', region: 'IL', dir: 'rtl' },
  fa: { name: 'فارسی', region: 'IR', dir: 'rtl' },
  tr: { name: 'Türkçe', region: 'TR', dir: 'ltr' },
  ur: { name: 'اردو', region: 'PK', dir: 'rtl' },
  sw: { name: 'Kiswahili', region: 'KE', dir: 'ltr' },
  am: { name: 'አማርኛ', region: 'ET', dir: 'ltr' },
  so: { name: 'Soomaali', region: 'SO', dir: 'ltr' },

  // Additional Major Languages
  ru: { name: 'Русский', region: 'RU', dir: 'ltr' },
  uk: { name: 'Українська', region: 'UA', dir: 'ltr' },
  ro: { name: 'Română', region: 'RO', dir: 'ltr' },
  hu: { name: 'Magyar', region: 'HU', dir: 'ltr' },
  hr: { name: 'Hrvatski', region: 'HR', dir: 'ltr' },
  my: { name: 'မြန်မာ', region: 'MM', dir: 'ltr' },
  km: { name: 'ខ្មែរ', region: 'KH', dir: 'ltr' },
  lo: { name: 'ລາວ', region: 'LA', dir: 'ltr' },
  si: { name: 'සිංහල', region: 'LK', dir: 'ltr' },
  ta: { name: 'தமிழ்', region: 'IN', dir: 'ltr' },
  te: { name: 'తెలుగు', region: 'IN', dir: 'ltr' },
  mr: { name: 'मराठी', region: 'IN', dir: 'ltr' },

  // Additional Pacific & Others
  tl: { name: 'Tagalog', region: 'PH', dir: 'ltr' },
  ms: { name: 'Bahasa Melayu', region: 'MY', dir: 'ltr' },
  pa: { name: 'ਪੰਜਾਬੀ', region: 'IN', dir: 'ltr' },
  gu: { name: 'ગુજરાતી', region: 'IN', dir: 'ltr' },
  kn: { name: 'ಕನ್ನಡ', region: 'IN', dir: 'ltr' },
  ml: { name: 'മലയാളം', region: 'IN', dir: 'ltr' },
  ny: { name: 'Chichewa', region: 'MW', dir: 'ltr' },
  qu: { name: 'Quechua', region: 'PE', dir: 'ltr' },
  ay: { name: 'Aymara', region: 'BO', dir: 'ltr' },
  gn: { name: 'Guaraní', region: 'PY', dir: 'ltr' },
  eu: { name: 'Euskara', region: 'ES', dir: 'ltr' },
  ca: { name: 'Català', region: 'ES', dir: 'ltr' },
  gl: { name: 'Galego', region: 'ES', dir: 'ltr' }
} as const;

export type LanguageCode = keyof typeof LANGUAGES;
export const DEFAULT_LANGUAGE = 'en';

export const RTL_LANGUAGES = Object.entries(LANGUAGES)
  .filter(([_, config]) => config.dir === 'rtl')
  .map(([code]) => code as LanguageCode);

export const isRTL = (lang: string) => RTL_LANGUAGES.includes(lang as LanguageCode);
export const getDir = (lang: string) => isRTL(lang) ? 'rtl' : 'ltr';
