import { BrowserWindow, session, type Session, type WebContents } from 'electron'
import { existsSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { isHtmlPath, isHttpUrl } from './source'
import { pathToFileURL } from 'node:url'

/** A capture failure with a pt-BR message for the site card. */
export class CaptureError extends Error {}

/** CSS viewport 1440 x 900 rendered at device scale factor 2, so every capture is 2880 x 1800 pixels. */
export const VIEWPORT = { width: 1440, height: 900, scale: 2 }
export const CAPTURE_SIZE = { width: VIEWPORT.width * VIEWPORT.scale, height: VIEWPORT.height * VIEWPORT.scale }
const LOAD_TIMEOUT_MS = 25_000
const SETTLE_MS = 1_500
const JPEG_QUALITY = 92
/** No "persist:" prefix: the session lives in memory only and is separate from the app's own. */
const PARTITION = 'captura-de-previa'

let captureSession: Session | null = null

function getCaptureSession(): Session {
  if (captureSession) return captureSession
  const ses = session.fromPartition(PARTITION)
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
  ses.setDevicePermissionHandler(() => false)
  ses.on('will-download', (event) => event.preventDefault())
  captureSession = ses
  return ses
}

let active = 0

function netErrorMessage(code: number): string {
  if (code === -105 || code === -137) return 'Endereço não encontrado. Confira se está escrito certo.'
  if (code === -106) return 'Sem conexão com a internet.'
  if (code <= -200 && code > -300) return 'O certificado de segurança do site é inválido.'
  if (code === -6) return 'Arquivo não encontrado.'
  if (code === -7 || code === -118) return 'O site demorou demais para responder.'
  return `Não foi possível abrir o site (erro ${code}).`
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new CaptureError(message)), ms) })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type DownloadListener = (event: Electron.Event, item: Electron.DownloadItem, contents: WebContents) => void

/**
 * Pages are captured in their light version, whatever the Windows colour setting, so previews look the same on every PC.
 * Done with the DevTools protocol of the capture window. The command only answers once the window has a page,
 * hence about:blank first; the setting then stays for the site's own pages and redirects. Best effort: on any
 * problem the capture goes on with the system setting.
 */
async function askForLightScheme(wc: WebContents): Promise<void> {
  try {
    await withTimeout(
      (async () => {
        await wc.loadURL('about:blank')
        wc.debugger.attach('1.3')
        await wc.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
      })(),
      5_000,
      'timeout',
    )
  } catch (err) {
    // A window destroyed meanwhile (the app is quitting) is not worth a log line.
    if (!wc.isDestroyed()) console.error('[preview] could not ask for the light colour scheme:', err)
  }
}

/**
 * Opens the page in a hidden, sandboxed, offscreen window and saves a 2880 x 1800 JPEG to `outFile`.
 * No preload, no Node, permissions denied, downloads cancelled, popups and dialogs blocked, audio muted.
 * Throws CaptureError with a pt-BR message when it fails.
 */
export async function captureToFile(type: 'url' | 'file', source: string, outFile: string): Promise<void> {
  if (type === 'url' && !isHttpUrl(source)) throw new CaptureError('Endereço inválido.')
  if (type === 'file' && !(isHtmlPath(source) && existsSync(source))) throw new CaptureError('Arquivo HTML não encontrado.')

  const ses = getCaptureSession()
  // Fresh content on "Atualizar prévia": no cache, and no cookies left from earlier captures when none is running.
  await ses.clearCache()
  if (active === 0) await ses.clearStorageData()

  active++
  const tmp = `${outFile}.tmp`
  let win: BrowserWindow | null = null
  let onDownload: DownloadListener | null = null
  try {
    win = new BrowserWindow({
      show: false,
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      useContentSize: true,
      frame: false,
      skipTaskbar: true,
      focusable: false,
      webPreferences: {
        session: ses,
        offscreen: { deviceScaleFactor: VIEWPORT.scale },
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        nodeIntegrationInSubFrames: false,
        nodeIntegrationInWorker: false,
        webSecurity: true,
        webviewTag: false,
        disableDialogs: true,
        backgroundThrottling: false,
        spellcheck: false,
        autoplayPolicy: 'document-user-activation-required',
      },
    })
    const wc = win.webContents
    wc.setAudioMuted(true)
    wc.setWindowOpenHandler(() => ({ action: 'deny' }))
    const allowed = (url: string) => isHttpUrl(url) || (type === 'file' && url.startsWith('file:'))
    wc.on('will-prevent-unload', (e) => e.preventDefault())
    wc.on('will-attach-webview', (e) => e.preventDefault())
    wc.on('login', (e, _details, _auth, callback) => { e.preventDefault(); callback() })
    await askForLightScheme(wc)

    let status = 0
    /** True once a page is shown. Before that, a cancelled download or redirect leaves nothing to capture. */
    let navigated = false
    let failNow: (error: CaptureError) => void = () => {}
    wc.on('did-navigate', (_e, _url, httpResponseCode) => { status = httpResponseCode; navigated = true })
    const loaded = new Promise<void>((resolve, reject) => {
      failNow = reject
      wc.once('did-finish-load', () => resolve())
      // -3 (aborted) also happens when a page replaces itself while loading, so it is not a failure by itself.
      wc.on('did-fail-load', (_e, code, _desc, _url, isMainFrame) => {
        if (isMainFrame && code !== -3) reject(new CaptureError(netErrorMessage(code)))
      })
      wc.once('render-process-gone', () => reject(new CaptureError('A página parou de responder durante a captura.')))
    })
    wc.on('will-navigate', (e) => { if (!allowed(e.url)) e.preventDefault() })
    wc.on('will-redirect', (e) => {
      if (allowed(e.url)) return
      e.preventDefault()
      if (e.isMainFrame && !navigated) failNow(new CaptureError('O site redireciona para um endereço que não é uma página da web.'))
    })
    onDownload = (_e, _item, contents) => {
      if (contents.id === wc.id && !navigated) failNow(new CaptureError('Este endereço baixa um arquivo em vez de abrir uma página.'))
    }
    ses.on('will-download', onDownload)

    // loadFile does not escape %, so a folder named "promo%20off" would not be found: build the file:// URL ourselves.
    const load = wc.loadURL(type === 'url' ? source : pathToFileURL(source).href)
    load.catch(() => { /* reported through did-fail-load */ })
    await withTimeout(loaded, LOAD_TIMEOUT_MS, 'O site demorou demais para carregar (mais de 25 segundos).')
    if (status >= 400) throw new CaptureError(`O site respondeu com erro ${status}.`)

    await sleep(SETTLE_MS)
    const image = await withTimeout(wc.capturePage(), 15_000, 'Não foi possível tirar a foto da página.')
    const { width, height } = image.getSize()
    if (image.isEmpty() || width !== CAPTURE_SIZE.width || height !== CAPTURE_SIZE.height) {
      throw new CaptureError(`A captura saiu com ${width} x ${height} pixels em vez de ${CAPTURE_SIZE.width} x ${CAPTURE_SIZE.height}.`)
    }
    writeFileSync(tmp, image.toJPEG(JPEG_QUALITY))
    renameSync(tmp, outFile)
  } finally {
    active--
    if (onDownload) ses.removeListener('will-download', onDownload)
    rmSync(tmp, { force: true })
    if (win && !win.isDestroyed()) win.destroy()
  }
}
