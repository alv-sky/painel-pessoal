import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const DEFAULT_PORT = 8787
export const MIN_PASSWORD_LENGTH = 6
const SESSION_MS = 30 * 24 * 60 * 60 * 1000

interface Stored {
  enabled: boolean
  port: number
  salt: string
  hash: string
  /** sha256 of each session token (never the token itself) and when it expires. */
  sessions: { id: string; exp: number }[]
}

const EMPTY: Stored = { enabled: false, port: DEFAULT_PORT, salt: '', hash: '', sessions: [] }
const sha = (v: string) => createHash('sha256').update(v).digest('hex')

/**
 * Settings of the phone access, kept in a small file next to the database (not inside it, so restoring a backup
 * never brings back an old password). The password is stored as a scrypt hash.
 */
export class AccessStore {
  private data: Stored
  private readonly file: string

  constructor(dir: string, private readonly now: () => number = Date.now) {
    this.file = join(dir, 'acesso-web.json')
    this.data = this.read()
  }

  private read(): Stored {
    try {
      if (!existsSync(this.file)) return { ...EMPTY, sessions: [] }
      const raw = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<Stored>
      const port = Number(raw.port)
      return {
        enabled: raw.enabled === true,
        port: Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : DEFAULT_PORT,
        salt: typeof raw.salt === 'string' ? raw.salt : '',
        hash: typeof raw.hash === 'string' ? raw.hash : '',
        sessions: Array.isArray(raw.sessions) ? raw.sessions.filter((s) => s && typeof s.id === 'string' && typeof s.exp === 'number') : [],
      }
    } catch {
      return { ...EMPTY, sessions: [] }
    }
  }

  private save(): void {
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, JSON.stringify(this.data, null, 2), { mode: 0o600 })
    renameSync(tmp, this.file)
  }

  get enabled(): boolean { return this.data.enabled }
  get port(): number { return this.data.port }
  get hasPassword(): boolean { return this.data.hash !== '' }

  setEnabled(enabled: boolean): void { this.data.enabled = enabled; this.save() }
  setPort(port: number): void { this.data.port = port; this.save() }

  /** A new password signs every phone out. */
  setPassword(password: string): void {
    const salt = randomBytes(16).toString('hex')
    this.data.salt = salt
    this.data.hash = scryptSync(password, salt, 32).toString('hex')
    this.data.sessions = []
    this.save()
  }

  verifyPassword(password: string): boolean {
    if (!this.hasPassword) return false
    const expected = Buffer.from(this.data.hash, 'hex')
    const actual = scryptSync(password, this.data.salt, 32)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  }

  /** Returns the token to put in the cookie. */
  createSession(): string {
    const token = randomBytes(32).toString('base64url')
    const t = this.now()
    this.data.sessions = this.data.sessions.filter((s) => s.exp > t).slice(-19)
    this.data.sessions.push({ id: sha(token), exp: t + SESSION_MS })
    this.save()
    return token
  }

  isSession(token: string | undefined): boolean {
    if (!token) return false
    const id = sha(token)
    const t = this.now()
    return this.data.sessions.some((s) => s.id === id && s.exp > t)
  }

  revoke(token: string | undefined): void {
    if (!token) return
    const id = sha(token)
    this.data.sessions = this.data.sessions.filter((s) => s.id !== id)
    this.save()
  }
}
