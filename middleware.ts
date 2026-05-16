import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Security middleware that adds protective headers to all responses
 */
export function middleware(request: NextRequest) {
  const requestHeaders = new Headers(request.headers)

  // Generate a unique nonce for this request for CSP
  const nonce = Buffer.from(Math.random().toString()).toString('base64').slice(0, 16)
  requestHeaders.set('X-Nonce', nonce)

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

  // Security Headers
  // Prevent clickjacking
  response.headers.set('X-Frame-Options', 'SAMEORIGIN')

  // Prevent MIME type sniffing
  response.headers.set('X-Content-Type-Options', 'nosniff')

  // Enable XSS protection (legacy, but still useful for older browsers)
  response.headers.set('X-XSS-Protection', '1; mode=block')

  // Referrer Policy - limit what gets sent in referer header
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  // Content Security Policy
  // This prevents inline scripts and requires https for external resources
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

  response.headers.set('Content-Security-Policy', cspHeader)

  // Permissions Policy (formerly Feature-Policy)
  response.headers.set('Permissions-Policy', 
    'geolocation=(self), microphone=(self), camera=(self), payment=(self)'
  )

  // HSTS - force HTTPS for 1 year
  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')
  }

  return response
}

// Matcher for which routes to apply middleware to
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
}
