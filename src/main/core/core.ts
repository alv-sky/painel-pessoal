import type { DatabaseSync } from 'node:sqlite'
import type { DataPaths } from './paths'

/**
 * What the data layer needs: an open database, the data folder and a clock.
 * No Electron here, so tests can build one with a temp folder.
 */
export interface Core {
  db: DatabaseSync
  paths: DataPaths
  now: () => Date
}
