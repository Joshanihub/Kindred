/**
 * Strict environment variable validation.
 * Ensures all critical variables are set and valid in production.
 */

type EnvironmentConfig = {
  supabaseUrl: string
  supabasePublishableKey: string
  supabaseServiceRoleKey: string
  stripeSecretKey: string
  stripePublishableKey: string
  nodeEnv: 'development' | 'production' | 'test'
  appUrl: string
}

function validateEnv(): EnvironmentConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development'
  if (nodeEnv !== 'development' && nodeEnv !== 'production' && nodeEnv !== 'test') {
    throw new Error('NODE_ENV must be development, production, or test')
  }
  const isDev = nodeEnv === 'development'

  // Supabase is always required
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseUrl || !supabaseUrl.startsWith('https://')) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL must be set to a valid HTTPS URL. Got: ' +
      (supabaseUrl ? supabaseUrl.slice(0, 20) + '...' : 'undefined')
    )
  }

  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabasePublishableKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not configured')
  }

  // Service role key only used server-side
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseServiceRoleKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured (server-side only)')
  }

  // Stripe is required in production
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY
  if (!stripeSecretKey && !isDev) {
    throw new Error('STRIPE_SECRET_KEY is required in production')
  }

  const stripePublishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  if (!stripePublishableKey && !isDev) {
    throw new Error('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is required in production')
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL
  if (!appUrl) {
    throw new Error('NEXT_PUBLIC_APP_URL is not configured')
  }

  return {
    supabaseUrl,
    supabasePublishableKey,
    supabaseServiceRoleKey,
    stripeSecretKey: stripeSecretKey || 'sk_test_placeholder',
    stripePublishableKey: stripePublishableKey || 'pk_test_placeholder',
    nodeEnv,
    appUrl,
  }
}

// Validate once at module load time
let config: EnvironmentConfig | null = null
let configError: Error | null = null

try {
  config = validateEnv()
} catch (error) {
  configError = error as Error
  // In production, this will crash the app immediately
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ Environment validation failed:', configError.message)
    throw configError
  }
}

export function getEnv(): EnvironmentConfig {
  if (configError && process.env.NODE_ENV === 'production') {
    throw configError
  }

  if (!config) {
    // Development fallback - but still validate
    try {
      config = validateEnv()
    } catch (error) {
      throw new Error('Environment not properly configured', { cause: error })
    }
  }

  return config
}

export function assertServerEnv() {
  if (typeof window !== 'undefined') {
    throw new Error('Server-only environment variables accessed on client')
  }
  return getEnv()
}
