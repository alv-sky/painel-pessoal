import { pathToFileURL } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import { isAppUrl, rendererLocation } from '../../src/main/window'

vi.mock('electron', () => ({ BrowserWindow: class {}, shell: {} }))

describe('renderer location', () => {
  it('ignores ELECTRON_RENDERER_URL in the installed app', () => {
    expect(rendererLocation(true, 'https://exemplo.com', 'C:\\app\\index.html')).toEqual({ devUrl: undefined, file: 'C:\\app\\index.html' })
    expect(rendererLocation(false, 'http://localhost:5173', 'C:\\app\\index.html').devUrl).toBe('http://localhost:5173')
    expect(rendererLocation(false, undefined, 'C:\\app\\index.html').devUrl).toBeUndefined()
    expect(rendererLocation(false, '', 'C:\\app\\index.html').devUrl).toBeUndefined()
  })
})

describe('isAppUrl', () => {
  const folders = ['C:\\Users\\cem%por', 'C:\\Users\\João', 'C:\\Users\\Ana #2', 'C:\\Program Files\\Painel Pessoal', 'C:\\Users\\a%20b']
  it.each(folders)('accepts the app page installed under %s', (folder) => {
    const file = `${folder}\\out\\renderer\\index.html`
    const loc = rendererLocation(true, undefined, file)
    // What the window shows after loadURL(pathToFileURL(file)), with a hash route.
    expect(isAppUrl(`${pathToFileURL(file).href}#/sites?site=3`, loc)).toBe(true)
    expect(isAppUrl(pathToFileURL(file).href.toUpperCase().replace('FILE:', 'file:'), loc)).toBe(true)
    expect(isAppUrl(pathToFileURL(`${folder}\\out\\renderer\\outra.html`).href, loc)).toBe(false)
  })

  it('accepts a "%" left unescaped in the path, and nothing else', () => {
    const loc = rendererLocation(true, undefined, 'C:\\Users\\cem%por\\out\\renderer\\index.html')
    expect(isAppUrl('file:///C:/Users/cem%por/out/renderer/index.html#/inicio', loc)).toBe(true)
    expect(isAppUrl('file:///C:/Users/cem%po/out/renderer/index.html', loc)).toBe(false)
    expect(isAppUrl('https://exemplo.com/C:/Users/cem%25por/out/renderer/index.html', loc)).toBe(false)
    expect(isAppUrl('não é url', loc)).toBe(false)
  })

  it('trusts only the dev server origin in development', () => {
    const loc = rendererLocation(false, 'http://localhost:5173', 'C:\\app\\index.html')
    expect(isAppUrl('http://localhost:5173/#/inicio', loc)).toBe(true)
    expect(isAppUrl('http://localhost:5174/', loc)).toBe(false)
    expect(isAppUrl(pathToFileURL('C:\\app\\index.html').href, loc)).toBe(false)
  })
})
