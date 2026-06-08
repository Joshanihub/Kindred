import { LANGUAGES, type LanguageCode } from './i18n-config';

export const formatters = {
  date: (lang: string, date: Date | string | number) => {
    const locale = getLocale(lang);
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(date));
  },

  time: (lang: string, date: Date | string | number) => {
    const locale = getLocale(lang);
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(date));
  },

  currency: (lang: string, amount: number, currency: string = 'USD') => {
    const locale = getLocale(lang);
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
    }).format(amount);
  },

  number: (lang: string, num: number) => {
    const locale = getLocale(lang);
    return new Intl.NumberFormat(locale).format(num);
  },

  plural: (lang: string, count: number, singular: string, plural: string) => {
    const locale = getLocale(lang);
    const pluralRule = new Intl.PluralRules(locale);
    const rule = pluralRule.select(count);
    return rule === 'one' ? singular : plural;
  },
};

export function getLocale(lang: string): string {
  const config = LANGUAGES[lang as keyof typeof LANGUAGES];
  if (!config) return 'en-US';
  return `${lang}-${config.region}`;
}
