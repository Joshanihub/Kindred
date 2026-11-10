import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { AuthConfigurationError, getAuth } from '@/lib/auth/server'
import createMiddleware from 'next-intl/middleware'
import { locales, defaultLocale } from './i18n'

/**
 * Locale middleware from next-intl
 */
const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'always', // Ensure locale is always present in the URL to prevent routing ambiguity
  localeDetection: true
})

/**
 * Map of non-prefixed routes to their locale-prefixed equivalents (lowercase for case-insensitive matching)
 */
const routeRedirects: Record<string, string> = {
  '/supplies': '/supply-hub',
  '/family': '/family-safety',
  '/verify': '/verification',
  '/translate': '/translations',
  '/health': '/mental-health',
  '/legal': '/legal-aid',
  '/orgs': '/organizations',
}

/**
 * Combined proxy/middleware for security headers, internationalization, and Neon Auth session management
 */
export default async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // 1. Handle Legacy Route Redirects
  const normalizedPathname = pathname.endsWith('/') && pathname.length > 1
    ? pathname.slice(0, -1)
    : pathname

  const normalizedPathnameLower = normalizedPathname.toLowerCase()
  for (const [fromPath, toPath] of Object.entries(routeRedirects)) {
    if (normalizedPathnameLower === fromPath || normalizedPathnameLower.startsWith(fromPath + '/')) {
      let targetPath = toPath
      if (normalizedPathnameLower !== fromPath) {
        const remainingPath = normalizedPathname.slice(fromPath.length)
        targetPath = toPath + remainingPath
      }
      const redirectUrl = new URL(targetPath, request.url)
      return NextResponse.redirect(redirectUrl)
    }
  }

  // 2. Handle Locale Redirection and Response Generation
  const requestId = crypto.randomUUID()
  request.headers.set('x-request-id', requestId)
  
  const response = intlMiddleware(request)
  
  // If intlMiddleware returns a redirect (e.g. adding a locale), return it immediately
  if (response.status >= 300 && response.status < 400) {
    return response
  }

  // Localized application pages remain public, matching the existing client-side auth behavior.
  const locale = pathname.split('/')[1] || defaultLocale
  let authResponse: NextResponse
  try {
    authResponse = await getAuth().middleware({
      loginUrl: `/${locale}/auth/sign-in`,
      publicRoutes: locales.map((supportedLocale) => `/${supportedLocale}`),
    })(request)
  } catch (error) {
    if (!(error instanceof AuthConfigurationError)) throw error
    return NextResponse.json(
      {
        error: 'Authentication is not configured on this deployment.',
        code: 'AUTH_CONFIGURATION_MISSING',
        statusCode: 503,
        requestId,
      },
      { status: 503, headers: { 'X-Request-Id': requestId } },
    )
  }

  if (authResponse.status >= 300 && authResponse.status < 400) {
    return authResponse
  }

  const localeHeader = response.headers.get('x-next-intl-locale')
  if (localeHeader) authResponse.headers.set('x-next-intl-locale', localeHeader)
  for (const cookie of response.cookies.getAll()) {
    authResponse.cookies.set(cookie)
  }

  // 3. Add request and security headers
  const finalResponse = authResponse
  finalResponse.headers.set('X-Request-Id', requestId)

  // 4. Add security headers
  const nonce = Buffer.from(Math.random().toString()).toString('base64').slice(0, 16)
  
  finalResponse.headers.set('X-Frame-Options', 'SAMEORIGIN')
  finalResponse.headers.set('X-Content-Type-Options', 'nosniff')
  finalResponse.headers.set('X-XSS-Protection', '1; mode=block')
  finalResponse.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  // Content Security Policy
  const isDev = process.env.NODE_ENV === 'development'
  const cspHeader = `
    default-src 'self';
    script-src 'self' 'nonce-${nonce}' https://cdn.jsdelivr.net https://js.stripe.com ${isDev ? "'unsafe-eval'" : ""};
    style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
    img-src 'self' data: https:;
    font-src 'self' https://fonts.gstatic.com;
    connect-src 'self' https: wss:;
    frame-src https://js.stripe.com;
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    upgrade-insecure-requests;
  `.replace(/\n/g, ' ').replace(/  +/g, ' ')

  finalResponse.headers.set('Content-Security-Policy', cspHeader)
  finalResponse.headers.set('X-Nonce', nonce)

  // Permissions Policy
  finalResponse.headers.set('Permissions-Policy', 
    'geolocation=(self), microphone=(self), camera=(self), payment=(self)'
  )

  // HSTS - force HTTPS for 1 year
  if (process.env.NODE_ENV === 'production') {
    finalResponse.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')
  }

  return finalResponse
}

export const config = {
  matcher: [
    // Enable a redirect to a matching locale at the root
    '/',

    // Match all paths except static assets and API routes
    '/((?!_next/static|_next/image|favicon.ico|public|api).*)'
  ],
}
