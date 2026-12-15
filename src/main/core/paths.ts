import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

export interface DataPaths {
  dataDir: string
  dbPath: string
  /** Everything served by app-media:// lives here. */
  mediaDir: string
  previewsDir: string
  bgDir: string
  /** Safety copies made before a restore. */
  safetyDir: string
}

export const DB_FILE = 'painel.db'

export function dataPaths(dataDir: string): DataPaths {
  const mediaDir = join(dataDir, 'media')
  return {
    dataDir,
    dbPath: join(dataDir, DB_FILE),
    mediaDir,
    previewsDir: join(mediaDir, 'previews'),
    bgDir: join(mediaDir, 'bg'),
    safetyDir: join(dataDir, 'copias-de-seguranca'),
  }
}

export function ensureDataDirs(p: DataPaths): void {
  for (const dir of [p.dataDir, p.mediaDir, p.previewsDir, p.bgDir]) mkdirSync(dir, { recursive: true })
}
