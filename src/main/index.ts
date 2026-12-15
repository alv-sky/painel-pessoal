import { app, BrowserWindow, dialog, Menu, nativeImage, session, Tray, type Session } from 'electron'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { CHANGED_EVENT, resolveTone, type ChangeScope, type Tone } from '@shared/contract'
import { isDamagedDatabaseError } from './backup/backup'
import { offerRecovery } from './backup/startupRecovery'
import { UserError } from './core/errors'
import { dataPaths } from './core/paths'
import { Store } from './core/store'
import type { MainContext } from './ipc/context'
import { createHandlers } from './ipc/handlers'
import { registerIpc } from './ipc/register'
import { handleMediaProtocol, registerMediaScheme } from './media/protocol'
import { getSettings } from './settings/settings'
import { PreviewService } from './sites/previews'
import { failInterruptedCaptures } from './sites/sites'
import { WebService } from './web/service'
import { backgroundColorFor, createMainWindow, isTrustedSender, rendererLocation, titleBarOverlay } from './window'

registerMediaScheme()
// Same id as appId in electron-builder.yml, so the window groups with the installed shortcut on the taskbar.
if (process.platform === 'win32') app.setAppUserModelId('com.painelpessoal.app')

// Screenshot mode (npm run shots, development only): made-up data in a fresh temp folder, see shots/run.ts.
const shotsMode = !app.isPackaged && process.argv.includes('--shots')
if (shotsMode) {
  app.commandLine.appendSwitch('force-device-scale-factor', '1')
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
}

// PAINEL_DATA_DIR (tests, screenshots) moves everything, Chromium's own files included, away from the real data folder.
const customDataDir = shotsMode ? mkdtempSync(join(tmpdir(), 'painel-shots-')) : process.env.PAINEL_DATA_DIR
if (customDataDir) app.setPath('userData', resolve(customDataDir))
const dataDir = app.getPath('userData')

const renderer = rendererLocation(app.isPackaged, process.env.ELECTRON_RENDERER_URL, join(__dirname, '../renderer/index.html'))

let mainWindow: BrowserWindow | null = null
/** Set once the data is open; a second launch uses it to bring a window back. */
let openWindow: (() => BrowserWindow) | null = null
let quitting = false
/** Brings the window back from the tray; set once the data is open. */
let trayShow: (() => void) | null = null

function lockDownSession(ses: Session): void {
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
  ses.setDevicePermissionHandler(() => false)
  ses.on('will-download', (event) => event.preventDefault())
}

function applyTone(tone: Tone): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.setTitleBarOverlay(titleBarOverlay(tone))
  mainWindow.setBackgroundColor(backgroundColorFor(tone))
}

/** Opens the data folder. A damaged database gets the recovery choices (offerRecovery) instead of only an error. */
async function openStore(): Promise<Store | null> {
  const paths = dataPaths(dataDir)
  for (;;) {
    try {
      return new Store(paths)
    } catch (err) {
      console.error('[startup] could not open the database:', err)
      if (!isDamagedDatabaseError(err) || !existsSync(paths.dbPath)) {
        dialog.showErrorBox('Painel Pessoal', err instanceof UserError ? err.message : `Não foi possível abrir os dados em ${dataDir}.`)
        return null
      }
      if (!(await offerRecovery(paths, new Date()))) return null
    }
  }
}

async function start(): Promise<void> {
  const store = await openStore()
  if (!store) {
    app.exit(1)
    return
  }
  failInterruptedCaptures(store.core)

  lockDownSession(session.defaultSession)
  if (!renderer.devUrl) Menu.setApplicationMenu(null)
  handleMediaProtocol(() => store.core.paths.mediaDir)

  const web = new WebService({ dataDir, rendererDir: dirname(renderer.file), mediaDir: () => store.core.paths.mediaDir })
  const emit = (scope: ChangeScope) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(CHANGED_EVENT, scope)
    web.broadcast(scope)
  }
  const ctx: MainContext = {
    store,
    core: () => store.core,
    window: () => mainWindow,
    emit,
    previews: new PreviewService(store, emit),
    appVersion: app.getVersion(),
    setTone: applyTone,
    web,
  }
  web.attach(registerIpc(createHandlers(ctx), { isTrustedSender: (event) => isTrustedSender(event, mainWindow, renderer), emit }))
  if (!shotsMode) await web.init()

  app.on('will-quit', () => {
    ctx.previews.stop()
    void web.stop()
    store.close()
  })
  const showWindow = () => {
    if (!mainWindow) { openWindow?.(); return }
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
  let tray: Tray | null = null
  const showTray = () => {
    if (tray) return
    tray = new Tray(nativeImage.createFromPath(join(dirname(renderer.file), 'icon-512.png')).resize({ width: 32, height: 32 }))
    tray.setToolTip('Painel Pessoal (acesso pelo celular ligado)')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir o painel', click: showWindow },
      { label: 'Sair', click: () => app.quit() },
    ]))
    tray.on('click', showWindow)
  }
  trayShow = showWindow
  let firstOpen = true
  const open = (): BrowserWindow => {
    const win = createMainWindow({
      hidden: firstOpen && process.argv.includes('--background') && web.active,
      tone: resolveTone(getSettings(store.core).background),
      preload: join(__dirname, '../preload/index.js'),
      renderer,
    })
    // While the phone access is on, closing the window keeps the app running in the tray so the phone still works.
    win.on('close', (event) => {
      if (quitting || !web.active) return
      event.preventDefault()
      win.hide()
      showTray()
    })
    win.on('closed', () => {
      mainWindow = null
      // The app has one window: closing it ends the app, even while hidden preview captures still run.
      app.quit()
    })
    mainWindow = win
    firstOpen = false
    return win
  }
  openWindow = open
  if (process.argv.includes('--background') && web.active) showTray()
  if (shotsMode) await (await import('./shots/run')).runShots(ctx, open)
  else open()
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) {
      if (openWindow && !quitting) openWindow()
      return
    }
    if (trayShow) trayShow()
    else mainWindow.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => { quitting = true })
  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', (event) => event.preventDefault())
  })
  // Never hand a client certificate to any page (the default would pick the first one in the store).
  app.on('select-client-certificate', (event, _wc, _url, _list, callback) => {
    event.preventDefault()
    callback()
  })
  app.whenReady().then(start).catch((err) => {
    console.error('[startup]', err)
    app.exit(1)
  })
}
