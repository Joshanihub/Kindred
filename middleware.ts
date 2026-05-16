import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import createMiddleware from 'next-intl/middleware'
import { locales, defaultLocale } from './i18n'

/**
 * Locale middleware from next-intl
 */
const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'as-needed' // Only show locale in URL if not default or if explicitly requested
})

/**
 * Combined middleware for security headers, internationalization, and Supabase session management
 */
export async function middleware(request: NextRequest) {
  // 1. Handle Locale Redirection and Response Generation
  // This must happen first as it handles the URL routing
  const response = intlMiddleware(request)

  // 2. Update Supabase session
  // We pass the response from intlMiddleware so it can persist cookies
  const finalResponse = await updateSession(request, response)

  // 3. Add security headers
  const nonce = Buffer.from(Math.random().toString()).toString('base64').slice(0, 16)
  
  finalResponse.headers.set('X-Frame-Options', 'SAMEORIGIN')
  finalResponse.headers.set('X-Content-Type-Options', 'nosniff')
  finalResponse.headers.set('X-XSS-Protection', '1; mode=block')
  finalResponse.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  // Content Security Policy
  const cspHeader = `
    default-src 'self';
    script-src 'self' 'nonce-${nonce}' https://cdn.jsdelivr.net https://js.stripe.com;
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

    // Set a cookie to remember the last locale for automatic redirects
    '/((?!_next|api|favicon.ico|public).*)',

    // Match all paths except static assets and API routes
    '/((?!_next/static|_next/image|favicon.ico|public|api).*)'
  ],
}
