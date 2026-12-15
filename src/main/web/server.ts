import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import { API_MANIFEST, type ChangeScope } from '@shared/contract'
import { contentTypeFor, resolveMediaRequest } from '../media/mediaFiles'
import type { Invoke } from '../ipc/register'
import type { AccessStore } from './access'
import { loginPage } from './loginPage'

const COOKIE = 'pp_session'
const MAX_BODY = 1_000_000
const FREE_ATTEMPTS = 5

/** Methods that open windows, dialogs or other programs on the computer. The phone never reaches them. */
const DESKTOP_ONLY = new Set([
  'finance.exportCsv', 'sites.uploadPreview', 'sites.pickHtmlFile', 'sites.open', 'sites.openWhatsApp',
  'settings.chooseBackgroundImage', 'data.openFolder', 'data.exportBackup', 'data.restoreBackup',
  'app.setTone', 'app.openExternal', 'web.status', 'web.configure',
])

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.map': 'application/json',
}

/** Addresses of this computer on the Tailscale network (100.64.0.0/10). */
export function tailscaleAddresses(): string[] {
  const found: string[] = []
  for (const list of Object.values(networkInterfaces())) {
    for (const i of list ?? []) {
      if (i.family !== 'IPv4' || i.internal) continue
      const [a, b] = i.address.split('.').map(Number)
      if (a === 100 && b! >= 64 && b! <= 127) found.push(i.address)
    }
  }
  return found
}

function sendJson(res: ServerResponse, status: number, body: unknown, extra: Record<string, string> = {}): void {
  const data = JSON.stringify(body ?? null)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra })
  res.end(data)
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const c of req) {
    size += (c as Buffer).length
    if (size > MAX_BODY) throw new Error('Pedido grande demais.')
    chunks.push(c as Buffer)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function cookieOf(req: IncomingMessage, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim()
  }
  return undefined
}

/**
 * The Host the phone or Tailscale Serve uses: this computer, a Tailscale address or name (*.ts.net, or a MagicDNS
 * short name without dots). Anything else is refused, so a web page using DNS rebinding cannot talk to the panel.
 */
export function allowedHost(host: string | undefined): boolean {
  if (!host) return false
  const bracketed = /^\[(.*)\](?::\d+)?$/.exec(host)
  const name = (bracketed ? bracketed[1]! : host.replace(/:\d+$/, '')).toLowerCase()
  if (name === 'localhost' || name === '::1' || name.endsWith('.ts.net')) return true
  const ip = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(name)
  if (ip) return ip[1] === '127' || (ip[1] === '100' && Number(ip[2]) >= 64 && Number(ip[2]) <= 127)
  return /^[a-z0-9-]+$/.test(name)
}

/** A POST must come from this very site: the Origin header, when sent, has to match the Host header. */
function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin
  if (!origin) return true
  try { return new URL(origin).host === req.headers.host } catch { return false }
}

export interface WebServerDeps {
  access: AccessStore
  /** Folder with the built interface (index.html and assets). */
  rendererDir: string
  mediaDir: () => string
  invoke: () => Invoke | null
  now?: () => number
}

/**
 * The panel for the phone: serves the same interface the window shows and the same API, behind a password.
 * Listens only on this computer (127.0.0.1, for Tailscale Serve) and on its Tailscale addresses, never on the Wi-Fi.
 */
export class WebServer {
  private servers: Server[] = []
  private readonly listening = new Set<string>()
  private port = 0
  private readonly streams = new Set<ServerResponse>()
  private failures = 0
  private lockedUntil = 0
  private keepAlive: NodeJS.Timeout | null = null

  constructor(private readonly deps: WebServerDeps) {}

  private now(): number { return (this.deps.now ?? Date.now)() }

  get running(): boolean { return this.servers.length > 0 }

  /** Returns the addresses it listens on. Throws when the local port is taken. */
  async start(requestedPort: number): Promise<string[]> {
    await this.stop()
    this.port = requestedPort
    const urls: string[] = []
    for (const host of ['127.0.0.1', ...tailscaleAddresses()]) {
      try {
        urls.push(await this.listenOn(host))
      } catch (err) {
        if (host === '127.0.0.1') { await this.stop(); throw err }
      }
    }
    this.keepAlive = setInterval(() => {
      for (const s of this.streams) s.write(': ping\n\n')
      // Tailscale may come up after the panel (both start with Windows): listen on its addresses once they appear.
      for (const host of tailscaleAddresses()) if (!this.listening.has(host)) this.listenOn(host).catch(() => { /* try again later */ })
    }, 25_000)
    this.keepAlive.unref()
    return urls
  }

  private async listenOn(host: string): Promise<string> {
    this.listening.add(host)
    const server = createServer((req, res) => { void this.handle(req, res) })
    try {
      await new Promise<void>((ok, bad) => {
        server.once('error', bad)
        server.listen(this.port, host, () => { server.off('error', bad); ok() })
      })
    } catch (err) {
      this.listening.delete(host)
      server.close()
      throw err
    }
    server.on('error', (e) => console.error('[web]', e))
    this.servers.push(server)
    const bound = (server.address() as { port: number }).port
    if (this.port === 0) this.port = bound // tests ask for any free port: the Tailscale address then uses the same one
    return `http://${host}:${bound}`
  }

  async stop(): Promise<void> {
    if (this.keepAlive) clearInterval(this.keepAlive)
    this.keepAlive = null
    for (const s of this.streams) s.end()
    this.streams.clear()
    const servers = this.servers
    this.servers = []
    this.listening.clear()
    await Promise.all(servers.map((s) => new Promise<void>((ok) => { s.close(() => ok()); s.closeAllConnections() })))
  }

  broadcast(scope: ChangeScope): void {
    for (const s of this.streams) s.write(`data: ${JSON.stringify({ scope })}\n\n`)
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('referrer-policy', 'same-origin')
    res.setHeader('x-frame-options', 'DENY')
    try {
      const url = new URL(req.url ?? '/', 'http://local')
      const path = url.pathname
      const secure = req.headers['x-forwarded-proto'] === 'https'
      if (!allowedHost(req.headers.host)) return sendJson(res, 403, { error: 'Acesso negado.' })

      if (req.method === 'POST' && path === '/auth/login') return await this.login(req, res, secure)

      const token = cookieOf(req, COOKIE)
      if (!this.deps.access.isSession(token)) {
        if (path.startsWith('/api/') || path.startsWith('/media/') || !(req.headers.accept ?? '').includes('text/html')) {
          return sendJson(res, 401, { error: 'Entre com a senha para continuar.' })
        }
        res.writeHead(200, {
          'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'",
        })
        res.end(loginPage(url.searchParams.get('e')))
        return
      }

      if (req.method === 'POST' && path === '/auth/logout') {
        if (!sameOrigin(req)) return sendJson(res, 403, { error: 'Acesso negado.' })
        this.deps.access.revoke(token)
        return sendJson(res, 200, { ok: true }, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` })
      }
      if (path === '/api/events' && req.method === 'GET') return this.events(req, res)
      if (path.startsWith('/api/') && req.method === 'POST') return await this.api(req, res, path)
      if (path.startsWith('/media/') && req.method === 'GET') return await this.media(res, path)
      if (req.method === 'GET' || req.method === 'HEAD') return await this.staticFile(res, path, req.method === 'HEAD')
      sendJson(res, 405, { error: 'Método não permitido.' })
    } catch (err) {
      console.error('[web]', err)
      if (!res.headersSent) sendJson(res, 500, { error: 'Algo deu errado. Tente de novo.' })
      else res.end()
    }
  }

  private async login(req: IncomingMessage, res: ServerResponse, secure: boolean): Promise<void> {
    const back = (code: string) => { res.writeHead(303, { location: `/?e=${code}`, 'cache-control': 'no-store' }); res.end() }
    if (!sameOrigin(req)) return sendJson(res, 403, { error: 'Acesso negado.' })
    const form = new URLSearchParams(await readBody(req))
    // Checked after the body arrives, right before the (synchronous) verify: logins sent together cannot all pass the lock.
    if (this.now() < this.lockedUntil) return back('2')
    if (!this.deps.access.verifyPassword(form.get('senha') ?? '')) {
      this.failures++
      if (this.failures >= FREE_ATTEMPTS) {
        this.lockedUntil = this.now() + Math.min(60_000 * 2 ** (this.failures - FREE_ATTEMPTS), 15 * 60_000)
        return back('2')
      }
      return back('1')
    }
    this.failures = 0
    this.lockedUntil = 0
    const token = this.deps.access.createSession()
    res.writeHead(303, {
      location: '/', 'cache-control': 'no-store',
      'set-cookie': `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${30 * 24 * 3600}${secure ? '; Secure' : ''}`,
    })
    res.end()
  }

  private events(req: IncomingMessage, res: ServerResponse): void {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' })
    res.write('retry: 3000\n\n')
    this.streams.add(res)
    req.on('close', () => this.streams.delete(res))
  }

  private async api(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
    if (!sameOrigin(req) || !(req.headers['content-type'] ?? '').startsWith('application/json')) {
      return sendJson(res, 403, { error: 'Acesso negado.' })
    }
    const [, , group, method] = path.split('/')
    const methods = (API_MANIFEST as Record<string, readonly string[]>)[group ?? '']
    if (!group || !method || !methods?.includes(method)) return sendJson(res, 404, { error: 'Método desconhecido.' })
    if (DESKTOP_ONLY.has(`${group}.${method}`)) return sendJson(res, 403, { error: 'Isso só funciona no computador.' })
    const invoke = this.deps.invoke()
    if (!invoke) return sendJson(res, 503, { error: 'O painel ainda está abrindo. Tente de novo.' })
    let args: unknown
    try { args = (JSON.parse(await readBody(req)) as { args?: unknown }).args ?? [] } catch { return sendJson(res, 400, { error: 'Pedido inválido.' }) }
    if (!Array.isArray(args)) return sendJson(res, 400, { error: 'Pedido inválido.' })
    try {
      sendJson(res, 200, { result: await invoke(group, method, args) ?? null })
    } catch (err) {
      sendJson(res, 400, { error: err instanceof Error ? err.message : 'Algo deu errado. Tente de novo.' })
    }
  }

  private async media(res: ServerResponse, path: string): Promise<void> {
    const file = resolveMediaRequest(this.deps.mediaDir(), `app-media://local${path.slice('/media'.length)}`)
    if (!file) return sendJson(res, 404, { error: 'Não encontrado.' })
    try {
      const data = await readFile(file)
      res.writeHead(200, { 'content-type': contentTypeFor(file)!, 'cache-control': 'private, no-cache' })
      res.end(data)
    } catch {
      sendJson(res, 404, { error: 'Não encontrado.' })
    }
  }

  private async staticFile(res: ServerResponse, path: string, headOnly: boolean): Promise<void> {
    let rel: string
    try { rel = decodeURIComponent(path) } catch { return sendJson(res, 400, { error: 'Pedido inválido.' }) }
    const root = resolve(this.deps.rendererDir)
    let full = resolve(root, `.${rel === '/' ? '/index.html' : rel}`)
    const inside = relative(root, full)
    if (inside.startsWith('..') || isAbsolute(inside)) return sendJson(res, 404, { error: 'Não encontrado.' })
    let info = await stat(full).catch(() => null)
    if (!info?.isFile()) {
      if (extname(rel)) return sendJson(res, 404, { error: 'Não encontrado.' })
      full = join(root, 'index.html')
      info = await stat(full).catch(() => null)
      if (!info) return sendJson(res, 404, { error: 'Não encontrado.' })
    }
    const type = TYPES[extname(full).toLowerCase()] ?? 'application/octet-stream'
    const hashed = inside.replace(/\\/g, '/').startsWith('assets/')
    res.writeHead(200, { 'content-type': type, 'content-length': String(info.size), 'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache' })
    if (headOnly) return void res.end()
    res.end(await readFile(full))
  }
}
