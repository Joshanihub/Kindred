import createMiddleware from 'next-intl/middleware';
import { locales, defaultLocale } from './i18n';

export default createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'as-needed',
  localeDetection: true,
});

export const config = {
  matcher: [
    '/',
    '/(en|es|fr|de|it|pt|pl|nl|el|cs|sv|no|da|zh-CN|zh-TW|ja|ko|hi|bn|th|vi|id|fil|ar|ar-EG|ar-SA|ar-AE|ar-MA|he|fa|tr|ur|sw|am|so|ru|uk|ro|hu|hr|my|km|lo|si|ta|te|mr|tl|ms|pa|gu|kn|ml|ny|qu|ay|gn|eu|ca|gl)/:path*',
    '/((?!_next|_vercel|.*\\..*|api).*)',
  ],
};
