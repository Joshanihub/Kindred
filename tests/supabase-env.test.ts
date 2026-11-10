import { afterEach, describe, expect, it } from 'vitest'

const originalEnv = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
}

afterEach(() => {
  Object.entries(originalEnv).forEach(([key, value]) => {
    if (value === undefined) {
      delete process.env[key as keyof typeof process.env]
    } else {
      process.env[key as keyof typeof process.env] = value
    }
  })
})

describe('Supabase env handling', () => {
  it('defers admin credential validation until the client is used', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    delete process.env.SUPABASE_SERVICE_ROLE_KEY

    const { getAdminClient } = await import('../lib/supabase')

    const client = getAdminClient()
    expect(() => client.from('users')).toThrow('Supabase admin credentials are not configured.')
  })
})
