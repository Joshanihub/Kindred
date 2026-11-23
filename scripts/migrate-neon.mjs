import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { Pool } from '@neondatabase/serverless'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const migrationDirectory = join(scriptDirectory, '..', 'db', 'migrations')
const migrationNamePattern = /^\d{4}_[a-z0-9][a-z0-9_-]*\.sql$/
const legacyAuthReferencePattern = /\bauth\.(?:users|uid)\b/i

async function loadMigrations() {
  const entries = await readdir(migrationDirectory, { withFileTypes: true })
  const names = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right))

  const migrations = []
  for (const name of names) {
    if (!migrationNamePattern.test(name)) {
      throw new Error(`Invalid Neon migration filename: ${name}`)
    }

    const sql = await readFile(join(migrationDirectory, name), 'utf8')
    if (legacyAuthReferencePattern.test(sql)) {
      throw new Error(`Neon migration ${name} contains an unsupported legacy Auth reference.`)
    }
    if (!sql.trim()) {
      throw new Error(`Neon migration ${name} is empty.`)
    }

    migrations.push({
      name,
      sql,
      checksum: createHash('sha256').update(sql).digest('hex'),
    })
  }
  return migrations
}

async function main() {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
    throw new Error('Usage: node scripts/migrate-neon.mjs [--check]')
  }

  const migrations = await loadMigrations()
  if (migrations.length === 0) {
    throw new Error('No Neon SQL migrations were found.')
  }

  if (args[0] === '--check') {
    console.log(`Validated ${migrations.length} Neon migration(s):`)
    for (const migration of migrations) {
      console.log(`${migration.name} ${migration.checksum}`)
    }
    return
  }

  const connectionString = process.env.DATABASE_URL_MIGRATE || process.env.DIRECT_URL
  if (!connectionString) {
    throw new Error('DATABASE_URL_MIGRATE or DIRECT_URL is required to apply Neon migrations.')
  }

  const pool = new Pool({ connectionString, max: 1 })
  let client
  try {
    client = await pool.connect()
    await client.query('BEGIN')
    await client.query(
      'SELECT pg_advisory_xact_lock(hashtext($1))',
      ['accord-neon-migrations']
    )
    const privilegeResult = await client.query(
      "SELECT has_schema_privilege(current_user, 'public', 'CREATE') AS can_create"
    )
    if (!privilegeResult.rows[0]?.can_create) {
      throw new Error(
        'DIRECT_URL role cannot create objects in the public schema; configure a migration-owner connection.'
      )
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        migration_name text PRIMARY KEY,
        checksum text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `)

    const appliedResult = await client.query(
      'SELECT migration_name, checksum FROM public.schema_migrations'
    )
    const applied = new Map(
      appliedResult.rows.map((row) => [row.migration_name, row.checksum])
    )

    for (const migration of migrations) {
      const previousChecksum = applied.get(migration.name)
      if (previousChecksum) {
        if (previousChecksum !== migration.checksum) {
          throw new Error(
            `Applied migration ${migration.name} was modified; add a new migration instead.`
          )
        }
        continue
      }

      await client.query(migration.sql)
      await client.query(
        'INSERT INTO public.schema_migrations (migration_name, checksum) VALUES ($1, $2)',
        [migration.name, migration.checksum]
      )
      console.log(`Applied ${migration.name}`)
    }

    await client.query('COMMIT')
    console.log('Neon migrations are up to date.')
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK')
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          'Migration failed and its transaction could not be rolled back.',
          { cause: rollbackError }
        )
      }
    }
    throw error
  } finally {
    client?.release()
    await pool.end()
  }
}

main().catch((error) => {
  console.error('Neon migration failed:', error)
  process.exitCode = 1
})
