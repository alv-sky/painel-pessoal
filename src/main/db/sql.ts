import type { DatabaseSync, SQLInputValue, StatementSync } from 'node:sqlite'

export type Params = Record<string, SQLInputValue>

const caches = new WeakMap<DatabaseSync, Map<string, StatementSync>>()

function statement(db: DatabaseSync, sql: string): StatementSync {
  let cache = caches.get(db)
  if (!cache) caches.set(db, (cache = new Map()))
  let st = cache.get(sql)
  if (!st) cache.set(sql, (st = db.prepare(sql)))
  return st
}

export function all<T>(db: DatabaseSync, sql: string, params: Params = {}): T[] {
  return statement(db, sql).all(params) as T[]
}

export function one<T>(db: DatabaseSync, sql: string, params: Params = {}): T | undefined {
  return statement(db, sql).get(params) as T | undefined
}

export function run(db: DatabaseSync, sql: string, params: Params = {}): { changes: number; lastId: number } {
  const r = statement(db, sql).run(params)
  return { changes: Number(r.changes), lastId: Number(r.lastInsertRowid) }
}

let savepoint = 0

/** Runs fn in a transaction (a savepoint when already inside one). Rolls back when fn throws. */
export function tx<T>(db: DatabaseSync, fn: () => T): T {
  if (db.isTransaction) {
    const name = `sp${++savepoint}`
    db.exec(`SAVEPOINT ${name}`)
    try {
      const result = fn()
      db.exec(`RELEASE ${name}`)
      return result
    } catch (err) {
      db.exec(`ROLLBACK TO ${name}`)
      db.exec(`RELEASE ${name}`)
      throw err
    }
  }
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw err
  }
}
