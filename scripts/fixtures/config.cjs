// Fake data for the Configurações screenshots only. Functions receive the call arguments, then { bg, settings }.
// State lives in this file, so editing categories or sliders in a UI_EVAL run behaves like the real thing.
const photo = `<svg xmlns='http://www.w3.org/2000/svg' width='1200' height='800'><defs><linearGradient id='a' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#1f3b57'/><stop offset='.55' stop-color='#a85a34'/><stop offset='1' stop-color='#efd3a0'/></linearGradient></defs><rect width='1200' height='800' fill='url(#a)'/><circle cx='250' cy='600' r='260' fill='#102a44' opacity='.55'/><circle cx='930' cy='640' r='210' fill='#6d2616' opacity='.45'/><rect x='520' y='300' width='280' height='500' fill='#1d1a22' opacity='.35'/></svg>`
const photoUrl = `data:image/svg+xml,${encodeURIComponent(photo)}`

let state = null
function settingsFor(ctx) {
  if (!state) {
    state = {
      ...ctx.settings,
      followUpDays: 5,
      monthlyGoalCents: 800000,
      defaultCountryCode: '55',
      background: { ...ctx.settings.background },
    }
  }
  return state
}

let nextId = 20
const categories = [
  { id: 1, kind: 'lucro', name: 'Sites novos' },
  { id: 2, kind: 'lucro', name: 'Manutenção mensal' },
  { id: 3, kind: 'lucro', name: 'Landing pages' },
  { id: 4, kind: 'despesa', name: 'Domínios' },
  { id: 5, kind: 'despesa', name: 'Ferramentas e licenças' },
  { id: 6, kind: 'despesa', name: 'Impostos' },
  { id: 7, kind: 'despesa', name: 'Publicidade' },
  { id: 8, kind: 'fixa', name: 'Internet' },
  { id: 9, kind: 'fixa', name: 'Hospedagem' },
  { id: 10, kind: 'fixa', name: 'Contador' },
]

module.exports = {
  'settings.get': async (ctx) => settingsFor(ctx),
  'settings.update': async (patch, ctx) => {
    const current = settingsFor(ctx)
    const { background, ...rest } = patch
    Object.assign(current, rest)
    current.background = { ...current.background, ...background }
    return current
  },
  'settings.chooseBackgroundImage': async (ctx) => {
    const current = settingsFor(ctx)
    current.background = { ...current.background, mode: 'imagem', imageUrl: current.background.imageUrl || photoUrl }
    return current
  },
  'settings.removeBackgroundImage': async (ctx) => {
    const current = settingsFor(ctx)
    current.background = { ...current.background, mode: 'preto', imageUrl: null }
    return current
  },
  'data.info': async () => ({
    appVersion: '1.0.0',
    dataDir: 'C:\\Users\\voce\\AppData\\Roaming\\Painel Pessoal',
    dbPath: 'C:\\Users\\voce\\AppData\\Roaming\\Painel Pessoal\\painel.db',
    mediaDir: 'C:\\Users\\voce\\AppData\\Roaming\\Painel Pessoal\\media',
  }),
  'data.exportBackup': async () => 'C:\\Users\\voce\\Documents\\painel-backup-2026-12-01.zip',
  'data.restoreBackup': async () => { throw new Error('O arquivo escolhido não é um backup do Painel Pessoal.') },
  'categories.list': async (...args) => {
    const kind = typeof args[0] === 'string' ? args[0] : undefined
    return categories.filter((c) => !kind || c.kind === kind).map((c) => ({ ...c }))
  },
  'categories.create': async (kind, name) => { const c = { id: nextId++, kind, name }; categories.push(c); return { ...c } },
  'categories.rename': async (id, name) => { const c = categories.find((x) => x.id === id); c.name = name; return { ...c } },
  'categories.remove': async (id) => { categories.splice(categories.findIndex((x) => x.id === id), 1) },
}
