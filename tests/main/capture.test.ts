import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { captureToFile } from '../../src/main/sites/capture'

/** What the tests drive: the capture session and the webContents of each capture window. */
interface FakeWebContents extends EventEmitter { id: number; order: string[] }
const fake = vi.hoisted(() => ({
  session: null as unknown as EventEmitter,
  windows: [] as { webContents: FakeWebContents; destroyed: boolean }[],
}))

/** Just enough of Electron for captureToFile. Pages never load by themselves: the tests emit the events. */
vi.mock('electron', async () => {
  const { EventEmitter } = await import('node:events')
  class Session extends EventEmitter {
    setPermissionRequestHandler() {}
    setPermissionCheckHandler() {}
    setDevicePermissionHandler() {}
    async clearCache() {}
    async clearStorageData() {}
  }
  let nextId = 1
  class WebContents extends EventEmitter {
    id = nextId++
    order: string[] = []
    debugger = {
      attach: (version: string) => { this.order.push(`attach ${version}`) },
      // Like Electron, a command sent before the window has any page never answers.
      sendCommand: (method: string, params: unknown) => {
        this.order.push(`${method} ${JSON.stringify(params)}`)
        return this.order.includes('load about:blank') ? Promise.resolve() : new Promise<void>(() => {})
      },
    }
    setAudioMuted() {}
    setWindowOpenHandler() {}
    /** about:blank loads at once; the site's page is driven by the events each test emits. */
    loadURL(url: string) {
      this.order.push(`load ${url}`)
      return url === 'about:blank' ? Promise.resolve() : new Promise<void>(() => {})
    }
    loadFile(file: string) { return this.loadURL(file) }
    async capturePage() {
      return { getSize: () => ({ width: 2880, height: 1800 }), isEmpty: () => false, toJPEG: () => Buffer.from([0xff, 0xd8, 0xff]) }
    }
  }
  class BrowserWindow {
    webContents = new WebContents()
    destroyed = false
    constructor() { fake.windows.push(this) }
    isDestroyed() { return this.destroyed }
    destroy() { this.destroyed = true }
  }
  fake.session = new Session()
  return { BrowserWindow, session: { fromPartition: () => fake.session } }
})

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'painel-capture-test-'))
  fake.windows.length = 0
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** Starts a capture and waits until the fake page started loading. */
async function start(source = 'https://cliente.com.br/') {
  const out = join(dir, 'previa.jpg')
  const done = captureToFile('url', source, out)
  done.catch(() => {})
  await vi.waitFor(() => expect(fake.windows[0]?.webContents.order.at(-1)).toBe(`load ${source}`))
  return { done, wc: fake.windows[0]!.webContents, out }
}

const navEvent = (url: string, isMainFrame: boolean) => ({ url, isMainFrame, preventDefault: vi.fn() })
const download = (contents: { id: number }) => fake.session.emit('will-download', { preventDefault: vi.fn() }, {}, contents, null)

describe('preview capture', () => {
  it('asks for the light version of the page before loading it', async () => {
    const { done, wc } = await start()
    expect(wc.order).toEqual([
      'load about:blank',
      'attach 1.3',
      'Emulation.setEmulatedMedia {"features":[{"name":"prefers-color-scheme","value":"light"}]}',
      'load https://cliente.com.br/',
    ])
    wc.emit('did-fail-load', {}, -106, 'INTERNET_DISCONNECTED', 'https://cliente.com.br/', true)
    await expect(done).rejects.toThrow('Sem conexão com a internet.')
  })

  it('fails at once with the reason when the address downloads a file', async () => {
    const listeners = fake.session.listenerCount('will-download')
    const { done, wc } = await start()
    expect(fake.session.listenerCount('will-download')).toBe(listeners + 1)
    download({ id: wc.id + 1000 }) // another capture window: not this one's business
    download(wc)
    await expect(done).rejects.toThrow('Este endereço baixa um arquivo em vez de abrir uma página.')
    expect(fake.windows[0]!.destroyed).toBe(true)
    expect(fake.session.listenerCount('will-download')).toBe(listeners)
  })

  it('fails at once when the page redirects to an address that is not a web page', async () => {
    const { done, wc } = await start()
    const sub = navEvent('mailto:a@b.com', false)
    wc.emit('will-redirect', sub)
    expect(sub.preventDefault).toHaveBeenCalled()
    const main = navEvent('app-media://local/bg/x.jpg', true)
    wc.emit('will-redirect', main)
    expect(main.preventDefault).toHaveBeenCalled()
    await expect(done).rejects.toThrow('O site redireciona para um endereço que não é uma página da web.')
  })

  it('goes on when a page that is already shown starts a download or a blocked redirect', async () => {
    const { done, wc, out } = await start()
    wc.emit('will-redirect', navEvent('https://cliente.com.br/inicio', true)) // allowed
    wc.emit('did-navigate', {}, 'https://cliente.com.br/inicio', 200)
    wc.emit('will-redirect', navEvent('intent://abrir-app', true))
    download(wc)
    wc.emit('did-finish-load')
    await expect(done).resolves.toBeUndefined()
    expect(existsSync(out)).toBe(true)
  })

  it('still reports load failures and HTTP errors', async () => {
    const a = await start()
    a.wc.emit('did-fail-load', {}, -105, 'NAME_NOT_RESOLVED', 'https://cliente.com.br/', true)
    await expect(a.done).rejects.toThrow('Endereço não encontrado.')
    fake.windows.length = 0
    const b = await start()
    b.wc.emit('did-navigate', {}, 'https://cliente.com.br/', 404)
    b.wc.emit('did-finish-load')
    await expect(b.done).rejects.toThrow('O site respondeu com erro 404.')
  })
})
