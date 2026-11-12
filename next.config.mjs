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

export default withNextIntl(nextConfig)
