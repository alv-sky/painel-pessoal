import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccessStore } from '../../src/main/web/access'
import { request } from 'node:http'
import { WebServer, allowedHost } from '../../src/main/web/server'

let dir: string
let server: WebServer
let access: AccessStore
let base = ''
const invoke = vi.fn(async (group: string, method: string, args: unknown[]) => ({ group, method, args }))

async function login(password: string): Promise<{ status: number; location: string | null; cookie: string | null }> {
  const res = await fetch(`${base}/auth/login`, {
    method: 'POST', redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ senha: password }),
  })
  return { status: res.status, location: res.headers.get('location'), cookie: res.headers.get('set-cookie') }
}

const cookieOf = (setCookie: string | null) => (setCookie ?? '').split(';')[0]!

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'painel-web-'))
  mkdirSync(join(dir, 'ui', 'assets'), { recursive: true })
  mkdirSync(join(dir, 'media', 'previews'), { recursive: true })
  writeFileSync(join(dir, 'ui', 'index.html'), '<!doctype html><title>app</title>')
  writeFileSync(join(dir, 'ui', 'assets', 'a.js'), 'console.log(1)')
  writeFileSync(join(dir, 'media', 'previews', 'x.png'), 'png')
  writeFileSync(join(dir, 'secret.txt'), 'secret')
  access = new AccessStore(dir)
  access.setPassword('segredo123')
  invoke.mockClear()
  server = new WebServer({ access, rendererDir: join(dir, 'ui'), mediaDir: () => join(dir, 'media'), invoke: () => invoke })
  const urls = await server.start(0)
  base = urls[0]!
})
afterEach(async () => {
  await server.stop()
  rmSync(dir, { recursive: true, force: true })
})

describe('sign in', () => {
  it('shows the sign-in page to pages and refuses data without a session', async () => {
    const page = await fetch(base, { headers: { accept: 'text/html' } })
    expect(page.status).toBe(200)
    expect(await page.text()).toContain('name="senha"')
    expect((await fetch(`${base}/api/sites/list`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status).toBe(401)
    expect((await fetch(`${base}/media/previews/x.png`)).status).toBe(401)
    expect((await fetch(`${base}/assets/a.js`)).status).toBe(401)
  })

  it('rejects a wrong password and accepts the right one', async () => {
    expect((await login('errada')).location).toBe('/?e=1')
    const ok = await login('segredo123')
    expect(ok.location).toBe('/')
    expect(ok.cookie).toMatch(/HttpOnly/)
    expect(ok.cookie).toMatch(/SameSite=Strict/)
  })

  it('locks after five wrong passwords, even for the right one', async () => {
    for (let i = 0; i < 5; i++) await login('errada')
    expect((await login('segredo123')).location).toBe('/?e=2')
  })

  it('wrong passwords sent all at once still lock it', async () => {
    await Promise.all(Array.from({ length: 12 }, () => login('errada')))
    expect((await login('segredo123')).location).toBe('/?e=2')
  })

  it('refuses requests for another Host name (DNS rebinding)', async () => {
    const status = (host: string) => new Promise<number>((ok, bad) => {
      const req = request(`${base}/`, { headers: { host, accept: 'text/html' } }, (res) => { res.resume(); ok(res.statusCode ?? 0) })
      req.on('error', bad)
      req.end()
    })
    expect(await status('evil.example.com:80')).toBe(403)
    expect(await status(new URL(base).host)).toBe(200)
    expect(['localhost:3000', '127.0.0.1', '[::1]:8080', '100.101.5.9:4321', 'pc.tail1234.ts.net', 'meu-pc:4321'].every(allowedHost)).toBe(true)
    expect(['evil.com', '192.168.0.10:80', '100.200.1.1', '10.0.0.1', '', 'a.b.c:1'].some(allowedHost)).toBe(false)
  })

  it('a new password signs every phone out', async () => {
    const cookie = cookieOf((await login('segredo123')).cookie)
    const call = () => fetch(`${base}/api/sites/list`, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: '{"args":[]}' })
    expect((await call()).status).toBe(200)
    access.setPassword('outra-senha')
    expect((await call()).status).toBe(401)
  })
})

describe('with a session', () => {
  let cookie = ''
  beforeEach(async () => { cookie = cookieOf((await login('segredo123')).cookie) })
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie, ...headers }, body: JSON.stringify(body) })

  it('runs a method of the contract with its arguments', async () => {
    const res = await post('/api/finance/listEntries', { args: [{ a: 1 }] })
    expect(await res.json()).toEqual({ result: { group: 'finance', method: 'listEntries', args: [{ a: 1 }] } })
    expect(invoke).toHaveBeenCalledWith('finance', 'listEntries', [{ a: 1 }])
  })

  it('returns the error message of a method that fails', async () => {
    invoke.mockRejectedValueOnce(new Error('Informe o nome.'))
    const res = await post('/api/sites/create', { args: [{}] })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Informe o nome.' })
  })

  it('never reaches the methods that open windows or dialogs on the computer', async () => {
    for (const path of ['/api/data/openFolder', '/api/web/configure', '/api/sites/openWhatsApp', '/api/finance/exportCsv']) {
      expect((await post(path, { args: [] })).status).toBe(403)
    }
    expect(invoke).not.toHaveBeenCalled()
  })

  it('refuses unknown methods, other sites and non-JSON posts', async () => {
    expect((await post('/api/finance/nope', { args: [] })).status).toBe(404)
    expect((await post('/api/sites/list', { args: [] }, { origin: 'https://evil.example' })).status).toBe(403)
    const form = await fetch(`${base}/api/sites/list`, { method: 'POST', headers: { 'content-type': 'text/plain', cookie }, body: '{}' })
    expect(form.status).toBe(403)
  })

  it('serves the interface, media images and nothing outside their folders', async () => {
    expect(await (await fetch(`${base}/#/inicio`, { headers: { cookie } })).text()).toContain('<title>app</title>')
    expect(await (await fetch(`${base}/assets/a.js`, { headers: { cookie } })).text()).toBe('console.log(1)')
    expect((await fetch(`${base}/media/previews/x.png`, { headers: { cookie } })).headers.get('content-type')).toBe('image/png')
    expect((await fetch(`${base}/media/previews/..%2F..%2Fsecret.txt`, { headers: { cookie } })).status).toBe(404)
    expect((await fetch(`${base}/..%2Fsecret.txt`, { headers: { cookie } })).status).toBe(404)
    expect((await fetch(`${base}/missing.js`, { headers: { cookie } })).status).toBe(404)
  })

  it('sends data changes to phones as events', async () => {
    const res = await fetch(`${base}/api/events`, { headers: { cookie } })
    const reader = res.body!.getReader()
    await reader.read() // the retry line
    server.broadcast('finance')
    const { value } = await reader.read()
    expect(new TextDecoder().decode(value)).toBe('data: {"scope":"finance"}\n\n')
    await reader.cancel()
  })

  it('signing out ends the session', async () => {
    await post('/auth/logout', {})
    expect((await post('/api/sites/list', { args: [] })).status).toBe(401)
  })
})
