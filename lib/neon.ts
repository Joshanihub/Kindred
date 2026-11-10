import { neon, Pool, type PoolClient } from '@neondatabase/serverless'
import { z } from 'zod'

const userIdSchema = z.string().uuid()

export function getDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured for Neon PostgreSQL.')
  }
  return databaseUrl
}

export function getSql() {
  return neon(getDatabaseUrl())
}

export function getDirectSql() {
  const directUrl = process.env.DIRECT_URL
  if (!directUrl) {
    throw new Error('DIRECT_URL is not configured for Neon PostgreSQL.')
  }

  return neon(directUrl)
}

let pool: Pool | undefined

function getPool(): Pool {
  pool ??= new Pool({ connectionString: getDatabaseUrl() })
  return pool
}

export async function withUserContext<T>(
  userId: string | null,
  operation: (client: PoolClient) => Promise<T>
): Promise<T> {
  const validatedUserId = userId === null ? null : userIdSchema.parse(userId)
  const client = await getPool().connect()

  try {
    await client.query('BEGIN')
    await client.query(
      "SELECT set_config('app.user_id', $1, true)",
      [validatedUserId ?? '']
    )
    const result = await operation(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        'Database operation failed and its transaction could not be rolled back.',
        { cause: rollbackError }
      )
    }
    throw error
  } finally {
    client.release()
  }
}
