import 'server-only'

import { betterAuth } from 'better-auth'
import { nextCookies } from 'better-auth/next-js'
import { Pool } from '@neondatabase/serverless'

export class AuthConfigurationError extends Error {
  constructor(readonly setting: 'DATABASE_URL' | 'BETTER_AUTH_SECRET', message: string) {
    super(message)
    this.name = 'AuthConfigurationError'
  }
}

function requiredAuthEnv(name: 'DATABASE_URL' | 'BETTER_AUTH_SECRET'): string {
  const value = process.env[name]
  if (!value) throw new AuthConfigurationError(name, `${name} is not configured.`)
  return value
}

export function getAuth() {
  const databaseUrl = requiredAuthEnv('DATABASE_URL')
  const secret = requiredAuthEnv('BETTER_AUTH_SECRET')
  if (secret.length < 32) {
    throw new AuthConfigurationError('BETTER_AUTH_SECRET', 'BETTER_AUTH_SECRET must contain at least 32 characters.')
  }

  return betterAuth({
    database: new Pool({ connectionString: databaseUrl }),
    emailAndPassword: { enabled: true },
    secret,
    baseURL: process.env.BETTER_AUTH_URL,
    plugins: [nextCookies()],
  })
}
