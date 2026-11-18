import { afterEach, describe, expect, it } from 'vitest'

const originalEnv = {
  DATABASE_URL: process.env.DATABASE_URL,
  DIRECT_URL: process.env.DIRECT_URL,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  NODE_ENV: process.env.NODE_ENV,
}

afterEach(() => {
  Object.entries(originalEnv).forEach(([key, value]) => {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  })
})

describe('Neon environment validation', () => {
  it('accepts Neon configuration without legacy database credentials', async () => {
    process.env.DATABASE_URL = 'postgresql://app:secret@db.example.test/app'
    process.env.BETTER_AUTH_SECRET = 'a'.repeat(32)
    process.env.BETTER_AUTH_URL = 'https://app.example.test'
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.example.test'
    delete process.env.DIRECT_URL
    delete process.env.STRIPE_SECRET_KEY
    delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY

    const { getEnv } = await import('@/lib/env')

    expect(getEnv()).toMatchObject({
      databaseUrl: process.env.DATABASE_URL,
      betterAuthSecret: process.env.BETTER_AUTH_SECRET,
      nodeEnv: 'test',
    })
  })

  it('rejects a non-PostgreSQL database URL', async () => {
    process.env.DATABASE_URL = 'https://db.example.test'
    process.env.BETTER_AUTH_SECRET = 'a'.repeat(32)
    process.env.BETTER_AUTH_URL = 'https://app.example.test'
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.example.test'

    const { getEnv } = await import('@/lib/env')

    expect(() => getEnv()).toThrow('DATABASE_URL must use the PostgreSQL protocol.')
  })
})
