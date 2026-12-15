/**
 * Test-only setup imported before the real main process (see harness-main.ts). It:
 * - answers native dialogs from PAINEL_HARNESS (a JSON file: { open: { "<title>": [paths] }, save: { "<title>": [paths] }, confirm: number }),
 * - records shell.openExternal / openPath instead of opening a browser,
 * - prints the stub page's console to stdout and quits when it logs "HARNESS DONE",
 * - checks the window's security flags and the app-media:// protocol from main.
 */
import AdmZip from 'adm-zip'
import { app, BrowserWindow, desktopCapturer, dialog, net, session, shell } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

interface HarnessConfig {
  open: Record<string, string[]>
  save: Record<string, string[]>
  confirm: number
  /** When asked for this file, write a tampered copy of `from` there first. */
  tampered?: { path: string; from: string }
}

const config = JSON.parse(readFileSync(process.env.PAINEL_HARNESS!, 'utf8')) as HarnessConfig
const log = (...args: unknown[]) => console.log('[harness]', ...args)

const next = (map: Record<string, string[]>, title: string | undefined): string | undefined => map[title ?? '']?.shift()

function makeTampered(): void {
  if (!config.tampered) return
  const zip = new AdmZip(config.tampered.from)
  zip.addFile('media/previews/evil.jpg', Buffer.from([0xff, 0xd8, 0xff]))
  zip.getEntry('media/previews/evil.jpg')!.entryName = '../../evil.jpg'
  zip.writeZip(config.tampered.path)
}

type OpenOptions = Electron.OpenDialogOptions
type SaveOptions = Electron.SaveDialogOptions
type BoxOptions = Electron.MessageBoxOptions
const optionsOf = <T>(a: unknown, b: unknown): T => (b ?? a) as T

dialog.showOpenDialog = (async (a: unknown, b?: unknown) => {
  const o = optionsOf<OpenOptions>(a, b)
  const file = next(config.open, o.title)
  if (file && config.tampered && file === config.tampered.path) makeTampered()
  log('open dialog', JSON.stringify(o.title), '->', file ?? '(cancel)', 'filters', JSON.stringify(o.filters))
  return { canceled: !file, filePaths: file ? [file] : [] }
}) as typeof dialog.showOpenDialog

dialog.showSaveDialog = (async (a: unknown, b?: unknown) => {
  const o = optionsOf<SaveOptions>(a, b)
  const file = next(config.save, o.title)
  log('save dialog', JSON.stringify(o.title), 'default', JSON.stringify(o.defaultPath), '->', file ?? '(cancel)')
  return { canceled: !file, filePath: file ?? '' }
}) as typeof dialog.showSaveDialog

dialog.showMessageBox = (async (a: unknown, b?: unknown) => {
  const o = optionsOf<BoxOptions>(a, b)
  log('message box', JSON.stringify({ title: o.title, message: o.message, detail: o.detail, buttons: o.buttons, cancelId: o.cancelId }))
  return { response: config.confirm, checkboxChecked: false }
}) as typeof dialog.showMessageBox

dialog.showErrorBox = (title, content) => {
  log('ERROR BOX', title, content)
  app.exit(1)
}

shell.openExternal = async (url: string) => { log('openExternal', url) }
shell.openPath = async (path: string) => { log('openPath', path); return '' }

setTimeout(() => { log('TIMEOUT'); app.exit(2) }, 140_000).unref()
// Keep painting when the test window is covered by other windows, so the window snapshots are current.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')

/** Present at runtime but missing from Electron's type definitions. */
const prefsOf = (win: BrowserWindow) =>
  (win.webContents as unknown as { getLastWebPreferences(): Electron.WebPreferences | null }).getLastWebPreferences()

let mainSeen = false
app.on('browser-window-created', (_e, win: BrowserWindow) => {
  if (mainSeen) {
    // Logged after the site loads, once the capture code has finished setting the window up
    // (a capture window first loads about:blank to ask for the light colour scheme).
    const onLoad = () => {
      if (win.webContents.getURL() === 'about:blank') return
      win.webContents.off('did-finish-load', onLoad)
      const p = prefsOf(win)
      log('extra window', JSON.stringify({
        url: win.webContents.getURL().slice(0, 60), offscreen: win.webContents.isOffscreen(), sandbox: p?.sandbox, contextIsolation: p?.contextIsolation,
        nodeIntegration: p?.nodeIntegration, preload: p?.preload ?? null, ownSession: win.webContents.session !== session.defaultSession,
        audioMuted: win.webContents.isAudioMuted(), visible: win.isVisible(),
      }))
    }
    win.webContents.on('did-finish-load', onLoad)
    return
  }
  mainSeen = true
  win.once('show', () => log('main window shown', JSON.stringify({ visible: win.isVisible(), background: win.getBackgroundColor() })))
  win.webContents.on('console-message', (e) => {
    console.log(`[page] ${e.level === 'error' || e.level === 'warning' ? `[${e.level}] ` : ''}${e.message}`)
    if (e.message === 'HARNESS DONE') void finish(win)
    if (e.message.startsWith('SNAP ')) void snapshot(win, e.message.slice(5))
  })
  // PAINEL_SCENARIO (flows.vite.config.ts): comma-separated script files run in the app page after every load.
  const scenario = process.env.PAINEL_SCENARIO
  if (scenario) {
    win.webContents.on('did-finish-load', () => {
      const code = scenario.split(',').map((file) => readFileSync(file, 'utf8')).join('\n;\n')
      // A restore reloads the window while the script still runs: that interruption is expected.
      win.webContents.executeJavaScript(code).catch((err: Error) => log(/WebFrame was removed/.test(err.message) ? 'scenario stopped by a reload' : 'scenario error', err.message))
    })
  }
  win.webContents.once('did-finish-load', () => {
    const p = prefsOf(win)
    log('main window', JSON.stringify({
      size: win.getSize(), min: win.getMinimumSize(), visible: win.isVisible(),
      contextIsolation: p?.contextIsolation, sandbox: p?.sandbox, nodeIntegration: p?.nodeIntegration, webSecurity: p?.webSecurity,
      url: win.webContents.getURL(),
    }))
  })
})

/** Picture of the whole window as Windows draws it, native title bar buttons included. */
async function snapshot(win: BrowserWindow, name: string): Promise<void> {
  const [width, height] = win.getSize()
  const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: width!, height: height! } })
  const source = sources.find((s) => s.id === win.getMediaSourceId())
  if (!source) return log('snapshot: window', win.getMediaSourceId(), JSON.stringify(win.getTitle()), 'not among', JSON.stringify(sources.map((s) => [s.id, s.name])))
  const file = join(dirname(process.env.PAINEL_HARNESS!), `window-${name}.png`)
  writeFileSync(file, source.thumbnail.toPNG())
  log('snapshot', name, file, JSON.stringify(source.thumbnail.getSize()))
}

async function finish(win: BrowserWindow): Promise<void> {
  const urls = [
    'app-media://local/previews/../../painel.db',
    'app-media://local/previews/%2e%2e/%2e%2e/painel.db',
    'app-media://local/previews/..%5c..%5cpainel.db',
    'app-media://local/painel.db',
    'app-media://local/previews/nao-existe.jpg',
  ]
  for (const url of urls) {
    try {
      const r = await net.fetch(url)
      log('protocol', url, '->', r.status)
    } catch (err) {
      log('protocol', url, '-> error', (err as Error).message)
    }
  }
  log('main window at end', JSON.stringify({ url: win.webContents.getURL(), size: win.getSize(), background: win.getBackgroundColor(), windows: BrowserWindow.getAllWindows().length }))
  app.exit(0)
}
