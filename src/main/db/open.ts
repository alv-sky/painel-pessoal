import { DatabaseSync } from 'node:sqlite'
import { fold } from '../core/text'
import { migrate } from './migrations'

/** Opens (or creates) the database, turns on foreign keys, registers fold() for accent insensitive search and migrates. */
export function openDatabase(file: string): DatabaseSync {
  const db = new DatabaseSync(file, { enableForeignKeyConstraints: true })
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;')
    db.function('fold', { deterministic: true }, (v) => (typeof v === 'string' ? fold(v) : v))
    migrate(db)
    return db
  } catch (err) {
    db.close()
    throw err
  }
}
