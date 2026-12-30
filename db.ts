// One small SQL adapter for local SQLite and hosted PostgreSQL, with real transactions.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import pg from 'pg'

export type Sql = {
  query<T>(sql: string, params?: SQLInputValue[]): Promise<T[]>
  run(sql: string, params?: SQLInputValue[]): Promise<number>
}
export type Db = Sql & {
  tx<T>(work: (tx: Sql) => Promise<T>): Promise<T>
  close(): Promise<void>
}

const schema = [
  'CREATE TABLE IF NOT EXISTS hotels (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, state TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password TEXT NOT NULL, hotel_id TEXT NOT NULL UNIQUE, created BIGINT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires BIGINT NOT NULL)',
  // a sorts before b, so each pair of players has one row.
  'CREATE TABLE IF NOT EXISTS friendships (a TEXT NOT NULL, b TEXT NOT NULL, requester TEXT NOT NULL, status TEXT NOT NULL, PRIMARY KEY (a, b))',
  'CREATE TABLE IF NOT EXISTS claims (key TEXT PRIMARY KEY, created BIGINT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY, recipient TEXT NOT NULL, sender TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS vacancies (owner TEXT NOT NULL, role TEXT NOT NULL, PRIMARY KEY (owner, role))',
  'CREATE TABLE IF NOT EXISTS jobs (owner TEXT NOT NULL, worker TEXT NOT NULL, role TEXT NOT NULL, PRIMARY KEY (owner, worker))',
  'CREATE TABLE IF NOT EXISTS entries (round BIGINT NOT NULL, account_id TEXT NOT NULL, data TEXT NOT NULL, created BIGINT NOT NULL, PRIMARY KEY (round, account_id))',
  'CREATE TABLE IF NOT EXISTS votes (round BIGINT NOT NULL, voter TEXT NOT NULL, entrant TEXT NOT NULL, created BIGINT NOT NULL, PRIMARY KEY (round, voter, entrant))',
]

export async function database(path: string, url?: string): Promise<Db> {
  const db = url ? postgres(url) : sqlite(path)
  for (const statement of schema) await db.run(statement)
  return db
}

function sqlite(path: string): Db {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout = 3000')
  const prepare = (sql: string) => db.prepare(sql.replace(/\$(\d+)/g, '?$1'))
  const direct: Sql = {
    query: async <T>(sql: string, params: SQLInputValue[] = []) => prepare(sql).all(...params) as T[],
    run: async (sql, params = []) => Number(prepare(sql).run(...params).changes),
  }
  // One connection: everything queues, so nothing slips into the middle of a transaction.
  let tail: Promise<unknown> = Promise.resolve()
  const queued = <T>(work: () => Promise<T>) => {
    const next = tail.then(work)
    tail = next.catch(() => {})
    return next
  }
  return {
    query: <T>(sql: string, params?: SQLInputValue[]) => queued(() => direct.query<T>(sql, params)),
    run: (sql, params) => queued(() => direct.run(sql, params)),
    tx: (work) =>
      queued(async () => {
        db.exec('BEGIN IMMEDIATE')
        try {
          const result = await work(direct)
          db.exec('COMMIT')
          return result
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
      }),
    close: () => queued(async () => db.close()),
  }
}

function postgres(url: string): Db {
  const pool = new pg.Pool({ connectionString: url, max: 5 })
  const on = (client: pg.Pool | pg.PoolClient): Sql => ({
    query: async <T>(sql: string, params: SQLInputValue[] = []) =>
      (await client.query(sql, params)).rows as T[],
    run: async (sql, params = []) => (await client.query(sql, params)).rowCount ?? 0,
  })
  return {
    ...on(pool),
    tx: async (work) => {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const result = await work(on(client))
        await client.query('COMMIT')
        return result
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      } finally {
        client.release()
      }
    },
    close: () => pool.end(),
  }
}
