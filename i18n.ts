import { getRequestConfig } from 'next-intl/server';

export const locales = [
  // European Languages
  'en', 'es', 'fr', 'de', 'it', 'pt', 'pl', 'nl', 'el', 'cs', 'sv', 'no', 'da',
  // Asian Languages
  'zh-CN', 'zh-TW', 'ja', 'ko', 'hi', 'bn', 'th', 'vi', 'id', 'fil',
  // Middle Eastern & African
  'ar', 'ar-EG', 'ar-SA', 'ar-AE', 'ar-MA', 'he', 'fa', 'tr', 'ur', 'sw', 'am', 'so',
  // Additional Major Languages
  'ru', 'uk', 'ro', 'hu', 'hr', 'my', 'km', 'lo', 'si', 'ta', 'te', 'mr',
  // Additional Pacific & Others
  'tl', 'ms', 'pa', 'gu', 'kn', 'ml', 'ny', 'qu', 'ay', 'gn', 'eu', 'ca', 'gl'
] as const;

export type Locale = typeof locales[number];

export const defaultLocale: Locale = 'en';

export default getRequestConfig(async ({ requestLocale }) => {
  const locale = (await requestLocale) || defaultLocale;

  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  };
});
