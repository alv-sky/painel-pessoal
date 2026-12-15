/**
 * End-to-end check of the real app: the real main process, preload and renderer, plus the test harness
 * (harness-setup.ts answers native dialogs and records external opens). Builds into out-flows/ (never out/).
 *
 *   npx electron-vite build -c tests/electron/flows.vite.config.ts
 *   PAINEL_DATA_DIR=<temp> PAINEL_HARNESS=<temp>/harness.json PAINEL_SCENARIO=tests/electron/flows/<step>.js \
 *     timeout 150 node_modules/electron/dist/electron.exe out-flows/main/harness.js
 *
 * The scenario file runs in the app page after every load and ends by logging "HARNESS DONE".
 */
import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import { alias, rendererPlugins } from '../../vite.shared'

const root = resolve(__dirname, '../..')
const out = resolve(root, 'out-flows')

export default defineConfig({
  main: {
    resolve: { alias },
    build: {
      outDir: resolve(out, 'main'),
      rollupOptions: { input: { index: resolve(root, 'src/main/index.ts'), harness: resolve(__dirname, 'harness-main.ts') } },
    },
  },
  preload: {
    resolve: { alias },
    build: { outDir: resolve(out, 'preload'), rollupOptions: { input: resolve(root, 'src/preload/index.ts') } },
  },
  renderer: {
    root: resolve(root, 'src/renderer'),
    resolve: { alias },
    plugins: rendererPlugins(),
    build: { outDir: resolve(out, 'renderer'), rollupOptions: { input: resolve(root, 'src/renderer/index.html') } },
  },
})
