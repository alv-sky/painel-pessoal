import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import { alias, rendererPlugins } from './vite.shared'

export default defineConfig({
  main: { resolve: { alias }, build: { rollupOptions: { input: resolve(__dirname, 'src/main/index.ts') } } },
  preload: { resolve: { alias }, build: { rollupOptions: { input: resolve(__dirname, 'src/preload/index.ts') } } },
  renderer: { root: 'src/renderer', resolve: { alias }, plugins: rendererPlugins(), build: { rollupOptions: { input: resolve(__dirname, 'src/renderer/index.html') } } },
})
