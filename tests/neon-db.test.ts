import { afterEach, describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import { getDatabaseUrl, getDirectSql } from '../lib/neon'

const originalDatabaseUrl = process.env.DATABASE_URL
const originalDirectUrl = process.env.DIRECT_URL
const originalPublicDatabaseUrl = process.env.NEXT_PUBLIC_DATABASE_URL

afterEach(() => {
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = originalDatabaseUrl

  if (originalDirectUrl === undefined) delete process.env.DIRECT_URL
  else process.env.DIRECT_URL = originalDirectUrl

  if (originalPublicDatabaseUrl === undefined) delete process.env.NEXT_PUBLIC_DATABASE_URL
  else process.env.NEXT_PUBLIC_DATABASE_URL = originalPublicDatabaseUrl
})

describe('Neon connection configuration', () => {
  it('does not accept a public environment variable as a database credential', () => {
    delete process.env.DATABASE_URL
    process.env.NEXT_PUBLIC_DATABASE_URL = 'postgresql://public-client.invalid/db'

    expect(() => getDatabaseUrl()).toThrow('DATABASE_URL is not configured')
  })

  it('requires the direct connection for migration clients', () => {
    delete process.env.DIRECT_URL
    process.env.DATABASE_URL = 'postgresql://runtime.invalid/db'

    expect(() => getDirectSql()).toThrow('DIRECT_URL is not configured')
  })

  it('uses an application-owned user ID and contains no Legacy integration Auth references', async () => {
    const migration = await readFile(
      new URL('../db/migrations/0001_core.sql', import.meta.url),
      'utf8'
    )

    expect(migration).toContain('auth_user_id text NOT NULL UNIQUE')
    expect(migration).toContain("current_setting('app.user_id', true)")
    expect(migration).not.toMatch(/\bauth\.(?:users|uid)\b/i)
  })
})
