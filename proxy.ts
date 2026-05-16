import createMiddleware from 'next-intl/middleware'
import { type NextRequest, NextResponse } from 'next/server'
import { locales, defaultLocale } from './i18n'
import { updateSession } from './lib/supabase/middleware'

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'as-needed',
  localeDetection: true,
})

// Map of non-prefixed routes to their locale-prefixed equivalents (lowercase for case-insensitive matching)
const routeRedirects: Record<string, string> = {
  '/supplies': '/supply-hub',
  '/family': '/family-safety',
  '/verify': '/verification',
  '/translate': '/translations',
  '/health': '/mental-health',
  '/legal': '/legal-aid',
  '/orgs': '/organizations',
}

export default async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Check if the pathname matches a non-prefixed route that needs redirecting
  // Handle both exact matches and paths with trailing slashes
  // Use lowercase for case-insensitive matching
  const pathnameLower = pathname.toLowerCase()
  const normalizedPathname = pathname.endsWith('/') && pathname.length > 1
    ? pathname.slice(0, -1)
    : pathname

  // Check for exact match or path children (using lowercase for case-insensitive matching)
  const normalizedPathnameLower = normalizedPathname.toLowerCase()
  for (const [fromPath, toPath] of Object.entries(routeRedirects)) {
    if (normalizedPathnameLower === fromPath || normalizedPathnameLower.startsWith(fromPath + '/')) {
      let targetPath = toPath
      // If it's a subpath, append the remaining path
      if (normalizedPathnameLower !== fromPath) {
        const remainingPath = normalizedPathname.slice(fromPath.length)
        targetPath = toPath + remainingPath
      }
      const redirectUrl = new URL(targetPath, request.url)
      return NextResponse.redirect(redirectUrl)
    }
  }

  const intlResponse = intlMiddleware(request)
  return updateSession(request, intlResponse)
}

export const config = {
  matcher: [
    // Match locale-prefixed routes
    '/((?:en|es|fr|de|it|pt|pl|nl|el|cs|sv|no|da|zh-CN|zh-TW|ja|ko|hi|bn|th|vi|id|fil|ar|ar-EG|ar-SA|ar-AE|ar-MA|he|fa|tr|ur|sw|am|so|ru|uk|ro|hu|hr|my|km|lo|si|ta|te|mr|tl|ms|pa|gu|kn|ml|ny|qu|ay|gn|eu|ca|gl)/(?:crisis|family-safety|impact|legal-aid|livelihood|maps|medical|mental-health|mentor|news|organizations|skills|supply-hub|translations|verification)(?:/.*)?)',
    // Also match non-prefixed routes that need redirecting (case-insensitive)
    '/((?:crisis|supplies|supply-hub|family|family-safety|verify|verification|translate|translations|skills|livelihood|news|medical|health|mental-health|legal|legal-aid|orgs|organizations|impact|maps|mentor)(?:/.*)?)',
  ],
}
