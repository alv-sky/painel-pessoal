// Renderer-only build used by `npm run shots:ui` (visual checks with a mocked window.api, no main process).
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { alias, rendererPlugins } from './vite.shared'

const tag = process.env.UI_TAG || 'ui'
export default defineConfig({
  root: 'src/renderer',
  base: './',
  resolve: { alias },
  plugins: rendererPlugins(),
  build: { outDir: resolve(__dirname, `out-ui-${tag}`), emptyOutDir: true },
})
