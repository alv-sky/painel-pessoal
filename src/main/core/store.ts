import { mkdirSync, rmdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { swapInBackup, unusedPath, writeBackup, type StagedBackup } from '../backup/backup'
import { openDatabase } from '../db/open'
import type { Core } from './core'
import { UserError } from './errors'
import { ensureDataDirs, type DataPaths } from './paths'

/** Owns the open database. Restoring a backup swaps it, so callers always read `store.core` again instead of keeping the db. */
export class Store {
  private current: Core

  constructor(readonly paths: DataPaths, now: () => Date = () => new Date()) {
    ensureDataDirs(paths)
    this.current = { db: openDatabase(paths.dbPath), paths, now }
  }

  get core(): Core {
    return this.current
  }

  /**
   * Replaces the database and media with a staged (already validated) backup.
   * Writes a safety copy of the current data to `safetyZip` first. When that is impossible (a damaged database
   * cannot be copied), the current files themselves are kept instead, moved unchanged into a folder of the same
   * name without ".zip". On any failure the current data is put back.
   */
  restore(staged: StagedBackup, safetyZip: string, appVersion: string): void {
    let keptDir: string | null = null
    try {
      mkdirSync(dirname(safetyZip), { recursive: true })
      writeBackup(this.current, safetyZip, appVersion)
    } catch (err) {
      console.error('[restore] safety copy failed, keeping the current files as they are:', err)
      keptDir = unusedPath(safetyZip.replace(/\.zip$/i, ''))
    }
    const oldDir = keptDir ?? join(this.paths.dataDir, `.dados-substituidos-${Date.now().toString(36)}`)
    this.current.db.close()
    let undo: (() => void) | null = null
    try {
      undo = swapInBackup(this.paths, staged, oldDir)
      this.current = { ...this.current, db: openDatabase(this.paths.dbPath) }
    } catch (err) {
      undo?.()
      this.current = { ...this.current, db: openDatabase(this.paths.dbPath) }
      // Only an empty folder is removed: if the undo left anything there, it is the user's data.
      try { rmdirSync(oldDir) } catch { /* not empty or already gone */ }
      if (err instanceof UserError) throw err
      throw new UserError('Não foi possível restaurar o backup. Os dados atuais foram mantidos.')
    }
    ensureDataDirs(this.paths)
    // The restore already happened: a leftover folder held by the antivirus or the indexer must not turn it into an error.
    if (!keptDir) {
      try { rmSync(oldDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }) } catch (err) { console.warn('[restore] could not remove', oldDir, err) }
    }
  }

  close(): void {
    this.current.db.close()
  }
}
