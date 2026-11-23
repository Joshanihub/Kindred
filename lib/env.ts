import { z } from 'zod'

const environmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1).optional(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url().optional(),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  CONTACT_FROM_EMAIL: z.string().email().optional(),
  CONTACT_TO_EMAIL: z.string().email().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
})

export type EnvironmentConfig = {
  databaseUrl: string
  directUrl?: string
  betterAuthSecret: string
  betterAuthUrl?: string
  stripeSecretKey?: string
  stripePublishableKey?: string
  mapboxAccessToken?: string
  resendApiKey?: string
  contactFromEmail?: string
  contactToEmail?: string
  nodeEnv: 'development' | 'production' | 'test'
  appUrl: string
}

function validateEnv(): EnvironmentConfig {
  const parsed = environmentSchema.safeParse(process.env)
  if (!parsed.success) {
    const missingKeys = parsed.error.issues
      .map((issue) => issue.path.join('.'))
      .filter(Boolean)
    throw new Error(`Invalid environment configuration: ${[...new Set(missingKeys)].join(', ')}`)
  }

  const env = parsed.data
  if (env.NODE_ENV === 'production' && (!env.STRIPE_SECRET_KEY || !env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)) {
    throw new Error('Stripe keys are required in production.')
  }

  const databaseUrl = new URL(env.DATABASE_URL)
  if (databaseUrl.protocol !== 'postgres:' && databaseUrl.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use the PostgreSQL protocol.')
  }

  return {
    databaseUrl: env.DATABASE_URL,
    directUrl: env.DIRECT_URL,
    betterAuthSecret: env.BETTER_AUTH_SECRET,
    betterAuthUrl: env.BETTER_AUTH_URL,
    stripeSecretKey: env.STRIPE_SECRET_KEY,
    stripePublishableKey: env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    mapboxAccessToken: env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN,
    resendApiKey: env.RESEND_API_KEY,
    contactFromEmail: env.CONTACT_FROM_EMAIL,
    contactToEmail: env.CONTACT_TO_EMAIL,
    nodeEnv: env.NODE_ENV,
    appUrl: env.NEXT_PUBLIC_APP_URL,
  }
}

export function getEnv(): EnvironmentConfig {
  return validateEnv()
}

export function assertServerEnv(): EnvironmentConfig {
  if (typeof window !== 'undefined') {
    throw new Error('Server-only environment variables accessed on client')
  }
  return getEnv()
}
