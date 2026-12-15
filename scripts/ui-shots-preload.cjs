// Mock of window.api for visual checks. Every method resolves to an empty value unless
// scripts/fixtures/<tag>.cjs exports a function for it: module.exports = { 'sites.list': async () => [...] }.
// Fixture functions receive the call arguments, then a context object { bg, settings }.
const path = require('node:path')
const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').split('=').slice(1).join('=')
const bg = arg('ui-bg') || 'preto'
const tag = arg('ui-tag') || 'ui'

// Synthetic photo-like background for the "imagem" mode (no network, no stock photo).
const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='1600' height='1000'><defs><linearGradient id='a' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#2b4a6f'/><stop offset='.5' stop-color='#b5653c'/><stop offset='1' stop-color='#f1d9a7'/></linearGradient><radialGradient id='b' cx='.75' cy='.25' r='.5'><stop offset='0' stop-color='#fff3d1' stop-opacity='.9'/><stop offset='1' stop-color='#fff3d1' stop-opacity='0'/></radialGradient></defs><rect width='1600' height='1000' fill='url(#a)'/><rect width='1600' height='1000' fill='url(#b)'/><circle cx='300' cy='760' r='320' fill='#16324f' opacity='.55'/><circle cx='1250' cy='820' r='260' fill='#7d2e1b' opacity='.45'/><rect x='640' y='380' width='360' height='620' fill='#1d1a22' opacity='.35'/></svg>`
const settings = {
  background: { mode: bg, imageUrl: bg === 'imagem' ? `data:image/svg+xml,${encodeURIComponent(svg)}` : null, tone: 'auto', imageTone: 'escuro', blur: 0, dim: 20 },
  messageTemplate: 'Olá, {cliente}! Tudo bem? Criei um site para o seu negócio, o {site}. Dá uma olhada: {link}\n\nSe gostar, o valor é {valor}. Posso te explicar os detalhes?',
  followUpDays: 3,
  monthlyGoalCents: null,
  defaultCountryCode: '55',
}

let fixture = {}
try { fixture = require(path.join(__dirname, 'fixtures', `${tag}.cjs`)) } catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND') console.error('fixture error', err)
}
const builtin = {
  'settings.get': async () => settings,
  'settings.update': async (patch) => Object.assign(settings, patch, { background: { ...settings.background, ...(patch && patch.background) } }),
  'data.info': async () => ({ appVersion: '1.0.0', dataDir: 'C:\Users\voce\AppData\Roaming\Painel Pessoal', dbPath: 'C:\Users\voce\AppData\Roaming\Painel Pessoal\painel.db', mediaDir: 'C:\Users\voce\AppData\Roaming\Painel Pessoal\media' }),
}
const listLike = /^(list|recent|search|history|fixedOccurrences|upcoming|summary)/

window.api = new Proxy({}, {
  get(_t, group) {
    if (group === 'onChanged') return () => () => {}
    return new Proxy({}, {
      get(_g, method) {
        return async (...args) => {
          const key = `${String(group)}.${String(method)}`
          const fn = fixture[key] || builtin[key]
          if (fn) return fn(...args, { bg, settings })
          return listLike.test(String(method)) ? [] : null
        }
      },
    })
  },
})
