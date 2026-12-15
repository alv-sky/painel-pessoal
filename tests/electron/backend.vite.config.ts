/**
 * Builds the real main process and preload with a stub renderer into out-backend/ (never out/), for checking the
 * Electron-only parts (window flags, app-media://, capture, dialogs, backup and restore) before the renderer exists.
 *
 *   npx electron-vite build -c tests/electron/backend.vite.config.ts
 *   PAINEL_DATA_DIR=<temp> PAINEL_HARNESS=<temp>/harness.json timeout 150 node_modules/electron/dist/electron.exe out-backend/main/harness.js
 *
 * See harness-setup.ts for the PAINEL_HARNESS file.
 */
import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import { alias } from '../../vite.shared'

const root = resolve(__dirname, '../..')
const out = resolve(root, 'out-backend')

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
    root: resolve(__dirname, 'stub'),
    build: { outDir: resolve(out, 'renderer'), rollupOptions: { input: resolve(__dirname, 'stub/index.html') } },
  },
})
