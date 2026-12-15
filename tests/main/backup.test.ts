import AdmZip from 'adm-zip'
import { closeSync, existsSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STATUS_PROPOSTA_ACEITA } from '@shared/contract'
import {
  BACKUP_APP, databaseLooksDamaged, isDamagedDatabaseError, isSafeEntryName, replaceUnreadableData, stageBackup, writeBackup,
} from '../../src/main/backup/backup'
import { UserError } from '../../src/main/core/errors'
import { dataPaths } from '../../src/main/core/paths'
import { Store } from '../../src/main/core/store'
import { SCHEMA_VERSION } from '../../src/main/db/migrations'
import { createEntry, listEntries } from '../../src/main/finance/entries'
import { mediaPath } from '../../src/main/media/mediaFiles'
import { getSettings, setBackgroundImage } from '../../src/main/settings/settings'
import { createSite, listSites, setContactStatus, setPreviewFile, statusHistory } from '../../src/main/sites/sites'
import { entry, makeStore, siteInput } from './helpers'

let t: ReturnType<typeof makeStore>
let work: string
beforeEach(() => {
  t = makeStore()
  work = mkdtempSync(join(tmpdir(), 'painel-backup-test-'))
})
afterEach(() => {
  t.cleanup()
  rmSync(work, { recursive: true, force: true })
})

/** Some data with a preview and a background image. */
function seed() {
  const site = createSite(t.core, siteInput({ name: 'Padaria', source: 'https://padaria.com.br' }), '55').site
  writeFileSync(mediaPath(t.core.paths.mediaDir, 'previews/site-1.jpg'), Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]))
  setPreviewFile(t.core, site.id, 'previews/site-1.jpg', 'captura')
  setContactStatus(t.core, site.id, STATUS_PROPOSTA_ACEITA)
  createEntry(t.core, entry({ description: 'Site da padaria', amountCents: 150000, siteId: site.id }))
  writeFileSync(mediaPath(t.core.paths.mediaDir, 'bg/fundo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  setBackgroundImage(t.core, 'bg/fundo.png', 'claro')
  return site
}

function backupFile(): string {
  const file = join(work, 'painel-backup.zip')
  writeBackup(t.core, file, '1.0.0')
  return file
}

/** Rewrites a backup with one entry changed, added or removed. */
function tamper(src: string, edit: (zip: AdmZip) => void): string {
  const zip = new AdmZip(src)
  edit(zip)
  const out = join(work, `tampered-${Math.random().toString(36).slice(2)}.zip`)
  zip.writeZip(out)
  return out
}

const staging = () => join(work, `staging-${Math.random().toString(36).slice(2)}`)

describe('backup file', () => {
  it('holds the database, every image and a manifest', () => {
    seed()
    const zip = new AdmZip(backupFile())
    const names = zip.getEntries().map((e) => e.entryName).sort()
    expect(names).toEqual(['manifest.json', 'media/bg/fundo.png', 'media/previews/site-1.jpg', 'painel.db'])
    const manifest = JSON.parse(zip.readAsText('manifest.json'))
    expect(manifest).toMatchObject({ app: BACKUP_APP, format: 1, schemaVersion: SCHEMA_VERSION, appVersion: '1.0.0' })
    expect(manifest.createdAt).toBe(t.core.now().toISOString())
    // No temp files left behind.
    expect(readdirSync(t.dir).filter((n) => n.startsWith('.backup'))).toEqual([])
    expect(readdirSync(work)).toEqual(['painel-backup.zip'])
  })

  it('validates and stages a good backup without touching current data', () => {
    seed()
    const file = backupFile()
    const dir = staging()
    const staged = stageBackup(file, dir)
    expect(staged.manifest.schemaVersion).toBe(SCHEMA_VERSION)
    expect(existsSync(join(dir, 'painel.db'))).toBe(true)
    expect(readFileSync(join(dir, 'media', 'previews', 'site-1.jpg'))).toEqual(Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]))
  })

  it('accepts only plain relative entry names', () => {
    expect(isSafeEntryName('media/previews/a.jpg')).toBe(true)
    for (const bad of ['../a.jpg', 'media/../../a.jpg', '/etc/passwd', 'C:/x.jpg', 'media\\..\\a.jpg', 'media//a.jpg', './a', '']) {
      expect(isSafeEntryName(bad)).toBe(false)
    }
  })
})

describe('restore validation (nothing changes when it fails)', () => {
  const expectRejected = (file: string, message: string | RegExp) => {
    const before = listEntries(t.core.db, {}).length
    expect(() => stageBackup(file, staging())).toThrow(message)
    expect(listEntries(t.core.db, {})).toHaveLength(before)
  }

  beforeEach(() => { seed() })

  it('rejects a file that is not a zip', () => {
    const file = join(work, 'falso.zip')
    writeFileSync(file, 'isto não é um zip')
    expectRejected(file, 'não é um backup válido')
  })

  it('rejects an entry that escapes the target folder', () => {
    const file = tamper(backupFile(), (zip) => {
      zip.addFile('media/previews/evil.jpg', Buffer.from([0xff, 0xd8, 0xff]))
      zip.getEntry('media/previews/evil.jpg')!.entryName = '../../evil.jpg'
    })
    expect(new AdmZip(file).getEntries().map((e) => e.entryName)).toContain('../../evil.jpg')
    expectRejected(file, 'caminhos de arquivo inválidos')
    expect(existsSync(join(work, '..', 'evil.jpg'))).toBe(false)
  })

  it('rejects unexpected files', () => {
    expectRejected(tamper(backupFile(), (zip) => zip.addFile('media/previews/run.bat', Buffer.from('del *'))), 'arquivos inesperados')
    expectRejected(tamper(backupFile(), (zip) => zip.addFile('outro.txt', Buffer.from('x'))), 'arquivos inesperados')
  })

  it('rejects a damaged database', () => {
    const file = tamper(backupFile(), (zip) => {
      const db = zip.readFile('painel.db')!
      for (let i = 100; i < db.length; i += 7) db[i] = (db[i]! ^ 0x5a) & 0xff
      zip.updateFile('painel.db', db)
    })
    expectRejected(file, /danificado|não é um backup válido/)
  })

  it('rejects a database without the expected tables', () => {
    const fake = join(work, 'fake.db')
    const db = new DatabaseSync(fake)
    db.exec(`CREATE TABLE coisas (x); PRAGMA user_version = ${SCHEMA_VERSION}`)
    db.close()
    const file = tamper(backupFile(), (zip) => zip.updateFile('painel.db', readFileSync(fake)))
    expectRejected(file, 'não é um backup válido')
  })

  it('rejects a wrong or missing manifest and a backup from a newer version', () => {
    const withManifest = (m: object) => tamper(backupFile(), (zip) => zip.updateFile('manifest.json', Buffer.from(JSON.stringify(m))))
    const good = { app: BACKUP_APP, format: 1, schemaVersion: SCHEMA_VERSION, createdAt: '', appVersion: '1.0.0' }
    expectRejected(withManifest({ ...good, app: 'Outro App' }), 'não é um backup válido')
    expectRejected(withManifest({ ...good, format: 2 }), 'não é um backup válido')
    expectRejected(withManifest({ ...good, schemaVersion: SCHEMA_VERSION + 1 }), 'versão mais nova')
    expectRejected(tamper(backupFile(), (zip) => zip.deleteFile('manifest.json')), 'não é um backup válido')
    expectRejected(tamper(backupFile(), (zip) => zip.deleteFile('painel.db')), 'não é um backup válido')
  })
})

describe('restore', () => {
  it('accepts a backup from schema 2 (before economias) and migrates it on restore', () => {
    seed()
    const old = join(work, 'v2.db')
    const zipped = new AdmZip(backupFile())
    writeFileSync(old, zipped.readFile('painel.db')!)
    const db = new DatabaseSync(old)
    db.exec(`DROP TABLE savings; DROP INDEX entries_installment_group;
      ALTER TABLE entries DROP COLUMN installment_group; ALTER TABLE entries DROP COLUMN installment_number;
      ALTER TABLE entries DROP COLUMN installment_count; ALTER TABLE sites DROP COLUMN project_folder; PRAGMA user_version = 2`)
    db.close()
    const file = tamper(backupFile(), (zip) => {
      zip.updateFile('painel.db', readFileSync(old))
      zip.updateFile('manifest.json', Buffer.from(JSON.stringify({ app: BACKUP_APP, format: 1, schemaVersion: 2, createdAt: '', appVersion: '1.0.0' })))
    })
    t.store.restore(stageBackup(file, staging()), join(t.core.paths.safetyDir, 'antes.zip'), '1.0.0')
    expect(listEntries(t.core.db, {}).map((e) => [e.description, e.installment])).toEqual([['Site da padaria', null]])
    expect(t.core.db.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: SCHEMA_VERSION })
  })

  it('replaces data and images, keeps a safety copy of what was there', () => {
    seed()
    const file = backupFile()

    // Change things after the backup.
    createEntry(t.core, entry({ description: 'Depois do backup' }))
    writeFileSync(mediaPath(t.core.paths.mediaDir, 'previews/novo.jpg'), 'x')

    const safety = join(t.core.paths.safetyDir, 'antes-de-restaurar.zip')
    t.store.restore(stageBackup(file, staging()), safety, '1.0.0')

    expect(listEntries(t.core.db, {}).map((e) => e.description)).toEqual(['Site da padaria'])
    const [site] = listSites(t.core)
    expect(site).toMatchObject({ name: 'Padaria', previewState: 'ok', contactStatus: 'proposta aceita' })
    expect(statusHistory(t.core, site!.id)).toHaveLength(1)
    expect(getSettings(t.core).background).toMatchObject({ mode: 'imagem', imageTone: 'claro' })
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'previews/novo.jpg'))).toBe(false)
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'previews/site-1.jpg'))).toBe(true)

    // The safety copy is itself a valid backup with the newer entry.
    const back = stageBackup(safety, staging())
    const db = new DatabaseSync(back.dbFile, { readOnly: true })
    expect(db.prepare('SELECT COUNT(*) AS n FROM entries').get()).toEqual(expect.objectContaining({ n: 2 }))
    db.close()
    expect(readdirSync(t.dir).filter((n) => n.startsWith('.dados-substituidos'))).toEqual([])
  })

  it.skipIf(process.platform !== 'win32')('puts the current data back when the swap fails', () => {
    seed()
    const file = backupFile()
    createEntry(t.core, entry({ description: 'Depois do backup' }))
    // On Windows an open file inside media/ makes renaming the folder fail.
    const handle = openSync(mediaPath(t.core.paths.mediaDir, 'previews/site-1.jpg'), 'r')
    try {
      expect(() => t.store.restore(stageBackup(file, staging()), join(t.core.paths.safetyDir, 's.zip'), '1.0.0')).toThrow('Nada foi alterado')
    } finally {
      closeSync(handle)
    }
    expect(listEntries(t.core.db, {}).map((e) => e.description).sort()).toEqual(['Depois do backup', 'Site da padaria'])
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'bg/fundo.png'))).toBe(true)
    createEntry(t.core, entry({ description: 'Ainda funciona' }))
  })
})

/** Overwrites `length` bytes of the closed database at `offset` (from the end when negative). */
function damage(file: string, offset: number, length: number, byte: number): void {
  const at = offset < 0 ? statSync(file).size + offset : offset
  const fd = openSync(file, 'r+')
  try { writeSync(fd, Buffer.alloc(length, byte), 0, length, at) } finally { closeSync(fd) }
}

describe('damaged current data', () => {
  // The failed copies are logged on purpose.
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
  afterEach(() => { vi.restoreAllMocks() })

  /** A good backup, then many more entries, then pages near the end of the database overwritten. */
  function damagedStore() {
    seed()
    const file = backupFile()
    t.core.db.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 3000)
      INSERT INTO entries (kind, description, amount_cents, date, notes, created_at)
      SELECT 'lucro', 'Lançamento ' || i, 100, '2026-11-30', printf('%.200c', 'x'), '2026-11-30T10:00:00.000Z' FROM n`)
    t.store.close()
    damage(t.core.paths.dbPath, -4096 * 4, 4096 * 3, 0xab)
    const store = new Store(dataPaths(t.dir), () => new Date(2026, 11, 1, 10, 0, 0))
    return { store, file }
  }

  it('restores over a database with damaged pages and keeps the damaged files, unchanged', () => {
    const { store, file } = damagedStore()
    try {
      expect(() => listEntries(store.core.db, {})).toThrow(/malformed/)
      expect(databaseLooksDamaged(store.core.db)).toBe(true)
      const damagedBytes = readFileSync(store.paths.dbPath)
      const safety = join(store.paths.safetyDir, 'antes-de-restaurar-x.zip')
      store.restore(stageBackup(file, staging()), safety, '1.0.0')

      expect(listEntries(store.core.db, {}).map((e) => e.description)).toEqual(['Site da padaria'])
      expect(databaseLooksDamaged(store.core.db)).toBe(false)
      // No zip could be made, so the current files were moved into a folder instead of being deleted.
      expect(existsSync(safety)).toBe(false)
      const kept = join(store.paths.safetyDir, 'antes-de-restaurar-x')
      expect(readFileSync(join(kept, 'painel.db'))).toEqual(damagedBytes)
      expect(existsSync(join(kept, 'media', 'previews', 'site-1.jpg'))).toBe(true)
      expect(existsSync(mediaPath(store.core.paths.mediaDir, 'previews/site-1.jpg'))).toBe(true)
    } finally {
      store.close()
    }
  })

  it('says the database is the problem when a backup of damaged data is exported', () => {
    const { store } = damagedStore()
    try {
      let error: unknown
      try { writeBackup(store.core, join(work, 'b.zip'), '1.0.0') } catch (err) { error = err }
      expect(error).toBeInstanceOf(UserError)
      expect((error as Error).message).toMatch(/banco de dados pode estar danificado/)
      expect(readdirSync(work)).toEqual(['painel-backup.zip'])
    } finally {
      store.close()
    }
  })

  it('recognises only damage errors, not every database error', () => {
    expect(isDamagedDatabaseError(Object.assign(new Error('file is not a database'), { errcode: 26 }))).toBe(true)
    expect(isDamagedDatabaseError(Object.assign(new Error('database disk image is malformed'), { errcode: 11 }))).toBe(true)
    expect(isDamagedDatabaseError(Object.assign(new Error('database is locked'), { errcode: 5 }))).toBe(false)
    expect(isDamagedDatabaseError(new UserError('Estes dados foram criados por uma versão mais nova do Painel Pessoal.'))).toBe(false)
    expect(isDamagedDatabaseError(null)).toBe(false)
  })

  describe('a database that cannot be opened at all', () => {
    function unreadable() {
      seed()
      const file = backupFile()
      t.store.close()
      damage(t.core.paths.dbPath, 0, 100, 0x42)
      const paths = dataPaths(t.dir)
      let error: unknown
      try { new Store(paths).close() } catch (err) { error = err }
      expect(isDamagedDatabaseError(error)).toBe(true)
      return { paths, file, damagedBytes: readFileSync(paths.dbPath) }
    }

    it('can start empty, with the damaged files kept', () => {
      const { paths, damagedBytes } = unreadable()
      const kept = join(paths.safetyDir, 'dados-danificados')
      replaceUnreadableData(paths, kept, null)
      const store = new Store(paths)
      try {
        expect(listEntries(store.core.db, {})).toEqual([])
        expect(listSites(store.core)).toEqual([])
        expect(readFileSync(join(kept, 'painel.db'))).toEqual(damagedBytes)
        expect(existsSync(join(kept, 'media', 'bg', 'fundo.png'))).toBe(true)
        expect(readdirSync(paths.previewsDir)).toEqual([])
      } finally {
        store.close()
      }
    })

    it('can restore a backup, with the damaged files kept', () => {
      const { paths, file, damagedBytes } = unreadable()
      const kept = join(paths.safetyDir, 'dados-danificados')
      replaceUnreadableData(paths, kept, file)
      const store = new Store(paths)
      try {
        expect(listEntries(store.core.db, {}).map((e) => e.description)).toEqual(['Site da padaria'])
        expect(getSettings(store.core).background).toMatchObject({ mode: 'imagem', imageTone: 'claro' })
        expect(readFileSync(join(kept, 'painel.db'))).toEqual(damagedBytes)
        expect(readdirSync(paths.dataDir).filter((n) => n.startsWith('.restauracao'))).toEqual([])
      } finally {
        store.close()
      }
    })

    it('changes nothing when the chosen file is not a backup', () => {
      const { paths, damagedBytes } = unreadable()
      const fake = join(work, 'falso.zip')
      writeFileSync(fake, 'isto não é um zip')
      const kept = join(paths.safetyDir, 'dados-danificados')
      expect(() => replaceUnreadableData(paths, kept, fake)).toThrow('não é um backup válido')
      expect(readFileSync(paths.dbPath)).toEqual(damagedBytes)
      expect(existsSync(kept)).toBe(false)
      expect(readdirSync(paths.dataDir).filter((n) => n.startsWith('.restauracao'))).toEqual([])
    })
  })
})
