import 'server-only'

import { getAuth } from '@/lib/auth/server'
import { getApplicationUserId } from '@/lib/auth/user-id'
import { Pool } from '@neondatabase/serverless'
import { z } from 'zod'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

function quoteIdentifier(identifier: string): string {
  if (!/^[a-z_][a-z0-9_]*$/i.test(identifier)) {
    throw new Error('Invalid database identifier.')
  }
  return `"${identifier}"`
}

type Filter =
  | { kind: 'eq'; column: string; value: unknown }
  | { kind: 'ilike'; column: string; value: string }
  | { kind: 'contains'; column: string; value: unknown[] }
  | { kind: 'or'; expression: string }
  | { kind: 'in'; column: string; value: unknown[] }
  | { kind: 'gte' | 'gt' | 'lte' | 'lt' | 'neq'; column: string; value: unknown }

type Mutation = {
  table: string
  action: 'select' | 'insert' | 'update' | 'delete'
  columns: string
  payload: Record<string, unknown> | unknown[] | null
  filters: Filter[]
  orderBy: Array<{ column: string; ascending: boolean }>
  limitValue: number | null
  countExact: boolean
  head: boolean
  conflicts: string | null
  singleRow: boolean
}

function tableName(table: string): string {
  if (!/^[a-z_][a-z0-9_]*$/i.test(table)) throw new Error('Invalid table name.')
  return `public.${quoteIdentifier(table)}`
}

class QueryBuilder implements PromiseLike<DatabaseResult> {
  private mutation: Mutation

  constructor(table: string, action: Mutation['action'] = 'select') {
    this.mutation = {
      table,
      action,
      columns: '*',
      payload: null,
      filters: [],
      orderBy: [],
      limitValue: null,
      countExact: false,
      head: false,
      conflicts: null,
      singleRow: false,
    }
  }

  select(columns = '*', options?: { count?: 'exact'; head?: boolean }): QueryBuilder {
    this.mutation.columns = columns
    this.mutation.countExact = options?.count === 'exact'
    this.mutation.head = options?.head === true
    return this
  }

  insert(payload: Record<string, unknown> | unknown[], options?: { onConflict?: string }): QueryBuilder {
    this.mutation.action = 'insert'
    this.mutation.payload = payload
    this.mutation.conflicts = options?.onConflict ?? null
    return this
  }

  upsert(payload: Record<string, unknown> | unknown[], options?: { onConflict?: string }): QueryBuilder {
    return this.insert(payload, options)
  }

  update(payload: Record<string, unknown>): QueryBuilder {
    this.mutation.action = 'update'
    this.mutation.payload = payload
    return this
  }

  delete(): QueryBuilder {
    this.mutation.action = 'delete'
    return this
  }

  eq(column: string, value: unknown): QueryBuilder {
    this.mutation.filters.push({ kind: 'eq', column, value })
    return this
  }

  ilike(column: string, value: string): QueryBuilder {
    this.mutation.filters.push({ kind: 'ilike', column, value })
    return this
  }

  contains(column: string, value: unknown[]): QueryBuilder {
    this.mutation.filters.push({ kind: 'contains', column, value })
    return this
  }

  in(column: string, value: unknown[]): QueryBuilder {
    this.mutation.filters.push({ kind: 'in', column, value })
    return this
  }

  gte(column: string, value: unknown): QueryBuilder {
    this.mutation.filters.push({ kind: 'gte', column, value })
    return this
  }

  gt(column: string, value: unknown): QueryBuilder {
    this.mutation.filters.push({ kind: 'gt', column, value })
    return this
  }

  lte(column: string, value: unknown): QueryBuilder {
    this.mutation.filters.push({ kind: 'lte', column, value })
    return this
  }

  lt(column: string, value: unknown): QueryBuilder {
    this.mutation.filters.push({ kind: 'lt', column, value })
    return this
  }

  neq(column: string, value: unknown): QueryBuilder {
    this.mutation.filters.push({ kind: 'neq', column, value })
    return this
  }

  or(expression: string): QueryBuilder {
    this.mutation.filters.push({ kind: 'or', expression })
    return this
  }

  order(column: string, options?: { ascending?: boolean }): QueryBuilder {
    this.mutation.orderBy.push({ column, ascending: options?.ascending !== false })
    return this
  }

  limit(value: number): QueryBuilder {
    this.mutation.limitValue = value
    return this
  }

  single(): QueryBuilder {
    this.mutation.singleRow = true
    return this
  }

  maybeSingle(): QueryBuilder {
    this.mutation.singleRow = true
    return this
  }

  then<TResult1 = DatabaseResult, TResult2 = never>(
    onfulfilled?: ((value: DatabaseResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return executeMutation(this.mutation).then(onfulfilled, onrejected)
  }

  catch<TResult = never>(
    onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null,
  ): Promise<DatabaseResult | TResult> {
    return executeMutation(this.mutation).catch(onrejected)
  }
}

export type DatabaseResult = {
  data: Record<string, unknown>[] | Record<string, unknown> | null
  error: Error | null
  count: number | null
}

async function executeMutation(mutation: Mutation): Promise<DatabaseResult> {
  const client = await pool.connect()
  const values: unknown[] = []
  try {
    await client.query('BEGIN')
    await client.query("SELECT set_config('app.user_id', $1, true)", [''])

    const where: string[] = []
    for (const filter of mutation.filters) {
      if (filter.kind === 'eq') {
        values.push(filter.value)
        where.push(`${quoteIdentifier(filter.column)} = $${values.length}`)
      } else if (filter.kind === 'ilike') {
        values.push(filter.value)
        where.push(`${quoteIdentifier(filter.column)}::text ILIKE $${values.length}`)
      } else if (filter.kind === 'contains') {
        values.push(JSON.stringify(filter.value))
        where.push(`${quoteIdentifier(filter.column)} @> $${values.length}::jsonb`)
      } else if (filter.kind === 'in') {
        values.push(filter.value)
        where.push(`${quoteIdentifier(filter.column)} = ANY($${values.length}::text[])`)
      } else if (filter.kind === 'gte' || filter.kind === 'gt' || filter.kind === 'lte' || filter.kind === 'lt' || filter.kind === 'neq') {
        values.push(filter.value)
        const operator = filter.kind === 'gte' ? '>=' : filter.kind === 'gt' ? '>' : filter.kind === 'lte' ? '<=' : filter.kind === 'lt' ? '<' : '<>'
        where.push(`${quoteIdentifier(filter.column)} ${operator} $${values.length}`)
      } else {
        const parts = filter.expression.split(',').map((part) => part.trim())
        const orWhere = parts.flatMap((part) => {
          const match = /^(.*)\.(ilike|eq)\.([^,]+)$/.exec(part)
          if (!match) return []
          const [, column, operator, raw] = match
          values.push(operator === 'ilike' ? `%${raw}%` : raw)
          return [`${quoteIdentifier(column)}${operator === 'ilike' ? '::text ILIKE' : ' ='} $${values.length}`]
        })
        if (orWhere.length) where.push(`(${orWhere.join(' OR ')})`)
      }
    }

    let sql = ''
    if (mutation.action === 'select') {
      const columns = mutation.columns === '*'
        ? '*'
        : mutation.columns
            .split(',')
            .map((column) => {
              const [name] = column.trim().split(':')
              return quoteIdentifier(name)
            })
            .join(', ')
      sql = `SELECT ${columns} FROM ${tableName(mutation.table)}`
    } else if (mutation.action === 'insert') {
      const rows = Array.isArray(mutation.payload) ? mutation.payload : [mutation.payload ?? {}]
      if (!rows.length) return { data: [], error: null, count: 0 }
      const record = rows[0] as Record<string, unknown>
      const columns = Object.keys(record)
      if (!columns.length) throw new Error('Insert requires at least one column.')
      const rowValues: unknown[][] = rows.map((row) => columns.map((column) => (row as Record<string, unknown>)[column]))
      const placeholders = rowValues.map((row, rowIndex) => `(${row.map((_, columnIndex) => {
        values.push(row[columnIndex])
        return `$${values.length}`
      }).join(', ')})`).join(', ')
      sql = `INSERT INTO ${tableName(mutation.table)} (${columns.map(quoteIdentifier).join(', ')}) VALUES ${placeholders} RETURNING *`
    } else if (mutation.action === 'update') {
      const payload = mutation.payload as Record<string, unknown>
      const assignments = Object.entries(payload).map(([column, value]) => {
        values.push(value)
        return `${quoteIdentifier(column)} = $${values.length}`
      })
      sql = `UPDATE ${tableName(mutation.table)} SET ${assignments.join(', ')}, updated_at = now() WHERE TRUE`
    } else {
      sql = `DELETE FROM ${tableName(mutation.table)} WHERE TRUE`
    }

    if (mutation.action !== 'insert' && where.length) {
      sql += ` AND ${where.join(' AND ')}`
    } else if (where.length) {
      sql += ` WHERE ${where.join(' AND ')}`
    }

    if (mutation.action === 'update' || mutation.action === 'delete') {
      sql += ' RETURNING *'
    }
    if (mutation.orderBy.length) {
      sql += ` ORDER BY ${mutation.orderBy.map((entry) => `${quoteIdentifier(entry.column)} ${entry.ascending ? 'ASC' : 'DESC'}`).join(', ')}`
    }
    if (mutation.limitValue !== null) sql += ` LIMIT ${mutation.limitValue}`

    const result = await client.query(sql, values)
    await client.query('COMMIT')

    if (mutation.action === 'select' && mutation.head) {
      return { data: null, error: null, count: result.rowCount }
    }
    if (mutation.action === 'select' && mutation.singleRow) {
      return { data: result.rows[0] ?? null, error: null, count: result.rowCount }
    }
    return { data: result.rows, error: null, count: result.rowCount }
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined)
    return { data: null, error: error instanceof Error ? error : new Error('Database operation failed.'), count: null }
  } finally {
    client.release()
  }
}

export function createDatabaseClient(userId?: string) {
  if (userId) {
    void z.string().uuid().safeParse(userId)
  }
  return {
    from(table: string) {
      return new QueryBuilder(table)
    },
    async rpc(functionName: string, args: Record<string, unknown> = {}) {
      if (!/^[a-z_][a-z0-9_]*$/i.test(functionName)) {
        return { data: null, error: new Error('Invalid database function name.') }
      }
      const client = await pool.connect()
      try {
        await client.query("SELECT set_config('app.user_id', $1, true)", [userId ?? ''])
        const columns = Object.keys(args)
        const values = Object.values(args)
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ')
        const sql = `SELECT public.${functionName}(${placeholders ? placeholders : ''})`
        const result = await client.query(sql, values)
        return { data: result.rows, error: null }
      } catch (error) {
        return { data: null, error: error instanceof Error ? error : new Error('Database function failed.') }
      } finally {
        client.release()
      }
    },
  }
}

export async function createRequestDatabase(request: Request) {
  const requestHeaders = request.headers
  let authUser: { id: string; email?: string | null } | null = null
  try {
    const session = await getAuth().api.getSession({ headers: requestHeaders })
    authUser = session?.user?.id
      ? { id: session.user.id, email: session.user.email }
      : null
  } catch {
    authUser = null
  }
  const applicationUserId = authUser?.id ? getApplicationUserId(authUser.id) : null
  return {
    client: createDatabaseClient(applicationUserId ?? undefined),
    user: authUser ? { data: { user: authUser }, error: null } : { data: { user: null }, error: new Error('Unauthorized') },
  }
}
