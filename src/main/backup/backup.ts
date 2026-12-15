import AdmZip from 'adm-zip'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import type { Core } from '../core/core'
import { fail, UserError } from '../core/errors'
import { DB_FILE, type DataPaths } from '../core/paths'
import { EXPECTED_TABLES, SCHEMA_VERSION, schemaVersionOf } from '../db/migrations'
import { contentTypeFor } from '../media/mediaFiles'

/**
 * A backup is one .zip with:
 *   manifest.json            { app, format, schemaVersion, createdAt, appVersion }
 *   painel.db                consistent copy made with VACUUM INTO
 *   media/previews/*, media/bg/*
 */
export const BACKUP_APP = 'Painel Pessoal'
export const BACKUP_FORMAT = 1
const MANIFEST = 'manifest.json'
const MEDIA_FOLDERS = ['previews', 'bg'] as const
const MAX_TOTAL_BYTES = 2 * 1024 ** 3
const INVALID = 'Este arquivo não é um backup válido do Painel Pessoal.'

export interface BackupManifest {
  app: string
  format: number
  schemaVersion: number
  createdAt: string
  appVersion: string
}

const tempName = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`

export function writeBackup(core: Core, target: string, appVersion: string): BackupManifest {
  const tmpDb = join(core.paths.dataDir, `${tempName('.backup')}.db`)
  const tmpZip = join(dirname(target), `${tempName('.painel-backup')}.tmp`)
  try {
    try {
      core.db.prepare('VACUUM INTO ?').run(tmpDb)
    } catch (err) {
      console.error('[backup] could not copy the database:', err)
      fail('Não foi possível copiar os dados atuais para o backup. O banco de dados pode estar danificado.')
    }
    const zip = new AdmZip()
    zip.addLocalFile(tmpDb, '', DB_FILE)
    for (const folder of MEDIA_FOLDERS) {
      const dir = join(core.paths.mediaDir, folder)
      if (!existsSync(dir)) continue
      for (const name of readdirSync(dir)) {
        const file = join(dir, name)
        if (contentTypeFor(name) && statSync(file).isFile()) zip.addLocalFile(file, `media/${folder}/`, name)
      }
    }
    const manifest: BackupManifest = {
      app: BACKUP_APP,
      format: BACKUP_FORMAT,
      schemaVersion: schemaVersionOf(core.db),
      createdAt: core.now().toISOString(),
      appVersion,
    }
    zip.addFile(MANIFEST, Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'))
    zip.writeZip(tmpZip)
    renameSync(tmpZip, target)
    return manifest
  } finally {
    rmSync(tmpDb, { force: true })
    rmSync(tmpZip, { force: true })
  }
}

/** Zip entry names must be plain relative paths: no drive, no leading slash, no backslash, no "." or ".." segment. */
export function isSafeEntryName(name: string): boolean {
  if (!name || name.includes('\\') || name.includes('\0') || name.startsWith('/') || /^[a-z]:/i.test(name)) return false
  const parts = name.replace(/\/$/, '').split('/')
  return parts.every((p) => p !== '' && p !== '.' && p !== '..')
}

function parseManifest(raw: string): BackupManifest {
  let m: unknown
  try { m = JSON.parse(raw) } catch { fail(INVALID) }
  const o = m as Partial<BackupManifest> | null
  if (!o || o.app !== BACKUP_APP || o.format !== BACKUP_FORMAT || !Number.isInteger(o.schemaVersion) || (o.schemaVersion as number) < 1) fail(INVALID)
  return {
    app: o.app,
    format: o.format,
    schemaVersion: o.schemaVersion as number,
    createdAt: typeof o.createdAt === 'string' ? o.createdAt : '',
    appVersion: typeof o.appVersion === 'string' ? o.appVersion : '',
  }
}

/** Opens the database read-only and checks integrity, tables and version. Closes it before returning. */
function checkDatabase(file: string, schemaVersion: number): void {
  let db: DatabaseSync
  try { db = new DatabaseSync(file, { readOnly: true }) } catch { fail(INVALID) }
  try {
    const integrity = db.prepare('PRAGMA integrity_check').all() as { integrity_check: string }[]
    if (integrity.length !== 1 || integrity[0]!.integrity_check !== 'ok') fail('O banco de dados dentro do backup está danificado.')
    const tables = new Set((db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((r) => r.name))
    // Older backups are migrated after the restore; `savings` only exists from schema 3 on.
    const required = schemaVersion < 3 ? EXPECTED_TABLES.filter((t) => t !== 'savings') : EXPECTED_TABLES
    if (!required.every((t) => tables.has(t))) fail(INVALID)
    if (schemaVersionOf(db) !== schemaVersion) fail(INVALID)
  } catch (err) {
    if (err instanceof UserError) throw err
    fail('O banco de dados dentro do backup está danificado.')
  } finally {
    db.close()
  }
}

export interface StagedBackup {
  manifest: BackupManifest
  dir: string
  dbFile: string
  mediaDir: string
}

/**
 * Validates a backup and extracts it into `stagingDir` (which must not exist yet). Touches nothing else.
 * Throws a UserError when the file is not a valid backup or comes from a newer version of the app.
 */
export function stageBackup(zipFile: string, stagingDir: string, appSchemaVersion = SCHEMA_VERSION): StagedBackup {
  let zip: AdmZip
  let entries: AdmZip.IZipEntry[]
  try {
    zip = new AdmZip(zipFile)
    entries = zip.getEntries()
  } catch {
    fail(INVALID)
  }
  const files = new Map<string, AdmZip.IZipEntry>()
  let total = 0
  for (const e of entries) {
    if (!isSafeEntryName(e.entryName)) fail('O backup contém caminhos de arquivo inválidos e não foi restaurado.')
    if (e.isDirectory) continue
    const name = e.entryName
    const isMedia = /^media\/(previews|bg)\/[^/]+$/.test(name) && contentTypeFor(name) !== null
    if (name !== MANIFEST && name !== DB_FILE && !isMedia) fail('O backup contém arquivos inesperados e não foi restaurado.')
    total += e.header.size
    if (total > MAX_TOTAL_BYTES) fail('O backup é grande demais.')
    files.set(name, e)
  }
  const manifestEntry = files.get(MANIFEST)
  const dbEntry = files.get(DB_FILE)
  if (!manifestEntry || !dbEntry) fail(INVALID)
  const read = (e: AdmZip.IZipEntry): Buffer => {
    try { return e.getData() } catch { fail('O backup está danificado (falha ao descompactar).') }
  }
  const manifest = parseManifest(read(manifestEntry).toString('utf8'))
  if (manifest.schemaVersion > appSchemaVersion) fail('Este backup foi feito por uma versão mais nova do Painel Pessoal. Atualize o aplicativo antes de restaurar.')

  const root = resolve(stagingDir)
  const mediaDir = join(root, 'media')
  mkdirSync(root)
  for (const folder of MEDIA_FOLDERS) mkdirSync(join(mediaDir, folder), { recursive: true })
  const dbFile = join(root, DB_FILE)
  writeFileSync(dbFile, read(dbEntry))
  checkDatabase(dbFile, manifest.schemaVersion)

  for (const [name, entry] of files) {
    if (!name.startsWith('media/')) continue
    const target = resolve(root, ...name.split('/'))
    const rel = relative(root, target)
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) fail('O backup contém caminhos de arquivo inválidos e não foi restaurado.')
    writeFileSync(target, read(entry))
  }
  return { manifest, dir: root, dbFile, mediaDir }
}

/** True for SQLite's "database disk image is malformed" (SQLITE_CORRUPT) and "file is not a database" (SQLITE_NOTADB). */
export function isDamagedDatabaseError(err: unknown): boolean {
  const e = err as { errcode?: unknown; message?: unknown } | null
  if (!e || typeof e !== 'object') return false
  if (typeof e.errcode === 'number') return (e.errcode & 0xff) === 11 || (e.errcode & 0xff) === 26
  return typeof e.message === 'string' && /malformed|not a database/i.test(e.message)
}

/** True when SQLite reports damage in the open database (or cannot even check it). */
export function databaseLooksDamaged(db: DatabaseSync): boolean {
  try {
    const rows = db.prepare('PRAGMA quick_check').all() as { quick_check: string }[]
    return rows.length !== 1 || rows[0]!.quick_check !== 'ok'
  } catch {
    return true
  }
}

/** `base`, or `base-2`, `base-3`... when it already exists, so nothing kept earlier is overwritten. */
export function unusedPath(base: string): string {
  let path = base
  for (let n = 2; existsSync(path); n++) path = `${base}-${n}`
  return path
}

/**
 * Moves the staged database and media into place, keeping the current ones in `oldDir`.
 * With `staged` null the data folder is only emptied, so the next open starts with new data.
 * The database must be closed. Returns an undo function that puts the old data back.
 */
export function swapInBackup(paths: DataPaths, staged: StagedBackup | null, oldDir: string): () => void {
  mkdirSync(oldDir, { recursive: true })
  const moves: Array<[from: string, to: string]> = []
  const move = (from: string, to: string) => {
    if (!existsSync(from)) return
    renameSync(from, to)
    moves.push([from, to])
  }
  const undo = () => {
    for (const [from, to] of [...moves].reverse()) {
      try {
        if (existsSync(from)) rmSync(from, { recursive: true, force: true })
        renameSync(to, from)
      } catch { /* best effort; the safety copy still has everything */ }
    }
    moves.length = 0
  }
  try {
    for (const suffix of ['', '-journal', '-wal', '-shm']) move(paths.dbPath + suffix, join(oldDir, DB_FILE + suffix))
    move(paths.mediaDir, join(oldDir, 'media'))
    if (staged) {
      move(staged.dbFile, paths.dbPath)
      move(staged.mediaDir, paths.mediaDir)
    }
  } catch {
    undo()
    fail('Não foi possível substituir os dados (algum arquivo está em uso). Nada foi alterado.')
  }
  return undo
}

/**
 * For a database that cannot be opened at all: moves the current database and images, unchanged, into `keptDir`
 * and puts the backup `zipFile` in their place (validated first; an invalid file changes nothing).
 * With `zipFile` null the folder is left without data, so the app starts empty. Nothing is deleted.
 */
export function replaceUnreadableData(paths: DataPaths, keptDir: string, zipFile: string | null): void {
  const staging = join(paths.dataDir, tempName('.restauracao'))
  try {
    swapInBackup(paths, zipFile ? stageBackup(zipFile, staging) : null, keptDir)
  } catch (err) {
    // Only an empty folder is removed: if anything is left there, it is the user's data.
    try { rmdirSync(keptDir) } catch { /* not empty or never made */ }
    throw err
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}
