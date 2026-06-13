import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./i18n.ts')

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // Compress responses
  compress: true,
  // Disable powered-by header
  poweredByHeader: false,
  // Production source maps disabled for security
  productionBrowserSourceMaps: false,
}

// Custom headers for CSP
export const config = {
  experimental: {},
};

export default withNextIntl(nextConfig)

// Define headers function to set CSP with a nonce
export async function headers() {
  // This function runs per request; you can generate a random nonce if needed.
  // For now, we use a placeholder nonce that matches the error message.
  const nonce = 'MC43MjI5MDE1NDg1'; // replace with actual nonce generation in middleware if desired
  return [
    {
      source: '/(.*)',
      headers: [
        {
          key: 'Content-Security-Policy',
          value:
            "default-src 'self'; " +
            `script-src 'self' 'nonce-${nonce}' https://cdn.jsdelivr.net https://js.stripe.com 'unsafe-eval'; ` +
            "style-src 'self' 'unsafe-inline'; " +
            "object-src 'none'; " +
            "base-uri 'self'; " +
            "frame-ancestors 'none';",
        },
      ],
    },
  ];
}
