import { BrowserWindow, shell, type IpcMainInvokeEvent, type TitleBarOverlayOptions } from 'electron'
import { pathToFileURL } from 'node:url'
import type { Tone } from '@shared/contract'
import { isHttpUrl } from './sites/source'

const OVERLAY_HEIGHT = 36

export function titleBarOverlay(tone: Tone): TitleBarOverlayOptions {
  // Transparent, so the app background shows behind the native buttons; only the symbols follow the tone.
  return { color: '#00000000', symbolColor: tone === 'claro' ? '#1c1c1e' : '#f5f5f7', height: OVERLAY_HEIGHT }
}

export const backgroundColorFor = (tone: Tone) => (tone === 'claro' ? '#FFFFFF' : '#000000')

export interface RendererLocation {
  /** electron-vite dev server (ELECTRON_RENDERER_URL), or undefined in production. */
  devUrl?: string
  /** Built index.html, used when there is no dev server. */
  file: string
}

/** The dev server address is a development switch: the installed app always loads its own files. */
export function rendererLocation(isPackaged: boolean, devUrl: string | undefined, file: string): RendererLocation {
  return { devUrl: isPackaged ? undefined : devUrl || undefined, file }
}

/** Percent-decoded path, or the path as it is when it holds a "%" that is not an escape (a folder named "cem%por"). */
function decodedPath(pathname: string): string {
  try { return decodeURIComponent(pathname) } catch { return pathname }
}

/** True for a URL of the app itself (any hash route), false for everything else. */
export function isAppUrl(url: string, loc: RendererLocation): boolean {
  try {
    const u = new URL(url)
    if (loc.devUrl) return u.origin === new URL(loc.devUrl).origin
    const app = new URL(pathToFileURL(loc.file).href)
    return u.protocol === 'file:' && decodedPath(u.pathname).toLowerCase() === decodedPath(app.pathname).toLowerCase()
  } catch {
    return false
  }
}

export function createMainWindow(opts: { tone: Tone; preload: string; renderer: RendererLocation; hidden?: boolean }): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    title: 'Painel Pessoal',
    backgroundColor: backgroundColorFor(opts.tone),
    titleBarStyle: 'hidden',
    titleBarOverlay: titleBarOverlay(opts.tone),
    autoHideMenuBar: true,
    webPreferences: {
      preload: opts.preload,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      nodeIntegrationInWorker: false,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false,
      devTools: !!opts.renderer.devUrl,
    },
  })
  win.once('ready-to-show', () => { if (!opts.hidden) win.show() })

  const wc = win.webContents
  const isApp = (url: string) => isAppUrl(url, opts.renderer)
  // Links never open inside the app: http(s) goes to the default browser, everything else is ignored.
  wc.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  const guard = (event: Electron.Event, url: string) => {
    if (isApp(url)) return
    event.preventDefault()
    if (isHttpUrl(url)) void shell.openExternal(url)
  }
  wc.on('will-navigate', guard)
  wc.on('will-redirect', guard)
  wc.on('will-attach-webview', (e) => e.preventDefault())

  // loadURL with an encoded file URL, not loadFile: loadFile leaves a "%" of the install path unescaped.
  void win.loadURL(opts.renderer.devUrl ?? pathToFileURL(opts.renderer.file).href)
  return win
}

/** IPC is accepted only from the main frame of the app window while it shows the app. */
export function isTrustedSender(event: IpcMainInvokeEvent, win: BrowserWindow | null, loc: RendererLocation): boolean {
  if (!win || win.isDestroyed() || event.sender !== win.webContents) return false
  const frame = event.senderFrame
  const main = win.webContents.mainFrame
  if (!frame || frame.parent !== null) return false
  if (frame.processId !== main.processId || frame.routingId !== main.routingId) return false
  return isAppUrl(frame.url, loc)
}
