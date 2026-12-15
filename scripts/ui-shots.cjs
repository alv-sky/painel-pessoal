// Visual check of the renderer alone, with a mocked window.api (see ui-shots-preload.cjs).
// Usage (bash):  UI_TAG=sites UI_ROUTES="sites,sites?site=3" UI_BGS=preto,branco,imagem UI_SIZE=1440x900 npm run shots:ui
// Routes are bare names without "#/" (Git Bash rewrites "/x" arguments into Windows paths).
// Output: shots-ui/<tag>/<bg>-<route>.png   Fixture (optional): scripts/fixtures/<tag>.cjs
const { app, BrowserWindow, dialog } = require('electron')
// Never block on a native error dialog or hang forever: this runs unattended.
dialog.showErrorBox = (title, content) => { console.error(title, content); process.exit(1) }
setTimeout(() => { console.error('ui-shots: timed out'); process.exit(1) }, 180_000).unref()
const path = require('node:path')
const fs = require('node:fs')

const root = path.resolve(__dirname, '..')
const tag = process.env.UI_TAG || 'ui'
const routes = (process.env.UI_ROUTES || 'inicio,financas,sites,config').split(',').map((s) => s.trim().replace(/^#?\/?/, '')).filter(Boolean)
const bgs = (process.env.UI_BGS || 'preto,branco,imagem').split(',').map((s) => s.trim()).filter(Boolean)
const [width, height] = (process.env.UI_SIZE || '1440x900').split('x').map(Number)
const wait = Number(process.env.UI_WAIT || 2200)
// Optional JS run in the page before the screenshot, for example to open a dialog: UI_EVAL="document.querySelector('[data-testid=novo-site]').click()"
const evalJs = process.env.UI_EVAL || ''

app.setPath('userData', fs.mkdtempSync(path.join(require('node:os').tmpdir(), `painel-ui-shots-${tag}-`)))
if (process.env.UI_GPU !== '1') app.disableHardwareAcceleration()
app.commandLine.appendSwitch('force-device-scale-factor', '1')
app.on('window-all-closed', () => {}) // keep running between windows
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

app.whenReady().then(async () => {
  const outDir = path.join(root, 'shots-ui', tag)
  fs.mkdirSync(outDir, { recursive: true })
  let failed = false
  for (const bg of bgs) {
    for (const route of routes) {
      const win = new BrowserWindow({
        width, height, show: false, useContentSize: true,
        webPreferences: {
          preload: path.join(__dirname, 'ui-shots-preload.cjs'),
          contextIsolation: false, sandbox: false, backgroundThrottling: false,
          additionalArguments: [`--ui-bg=${bg}`, `--ui-tag=${tag}`],
        },
      })
      const name = `${bg}-${route.replace(/[^a-z0-9]+/gi, '_') || 'root'}`
      win.webContents.on('console-message', (e) => {
        if (e.level === 'error' || e.level === 'warning') console.log(`[${name}] ${e.level}: ${e.message}`)
      })
      win.webContents.on('render-process-gone', (_e, d) => { failed = true; console.log(`[${name}] renderer gone: ${d.reason}`) })
      try { await win.loadFile(path.join(root, `out-ui-${tag}`, 'index.html'), { hash: `/${route}` }) } catch (err) { failed = true; console.log(`[${name}] load failed: ${err.message}`); win.destroy(); continue }
      await sleep(wait)
      if (evalJs) {
        try { await win.webContents.executeJavaScript(evalJs, true) } catch (err) { console.log(`[${name}] UI_EVAL failed: ${err.message}`) }
        await sleep(900)
      }
      const img = await win.webContents.capturePage()
      const file = path.join(outDir, `${name}.png`)
      fs.writeFileSync(file, img.toPNG())
      console.log(`saved ${path.relative(root, file)} ${img.getSize().width}x${img.getSize().height}`)
      win.destroy()
    }
  }
  app.exit(failed ? 1 : 0)
})
