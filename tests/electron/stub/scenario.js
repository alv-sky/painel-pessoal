// Backend check run inside the real app window (sandboxed, contextIsolation, the real preload).
// Every step logs "STEP <name> OK <json>" or "STEP <name> FAIL <message>"; harness-setup.ts prints them.
const api = window.api
const events = []
api.onChanged((scope) => events.push(scope))

const log = (msg) => console.log(msg)
const fmt = (v) => JSON.stringify(v, (_k, x) => (typeof x === 'string' && x.length > 160 ? `${x.slice(0, 160)}…` : x))
async function step(name, fn) {
  try {
    const r = await fn()
    log(`STEP ${name} OK ${fmt(r)}`)
    return r
  } catch (err) {
    log(`STEP ${name} FAIL ${err && err.message}`)
    return undefined
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function waitPreview(id, timeoutMs = 45000) {
  const start = Date.now()
  for (;;) {
    const site = (await api.sites.list()).find((s) => s.id === id)
    if (site.previewState !== 'capturing') return { ...site, waitedMs: Date.now() - start }
    if (Date.now() - start > timeoutMs) throw new Error('still capturing')
    await sleep(300)
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = document.createElement('img')
    img.style.width = '360px'
    img.onload = () => resolve({ naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight })
    img.onerror = () => reject(new Error(`image did not load: ${url}`))
    img.src = url
    document.body.appendChild(img)
  })
}

async function phase1() {
  // Looked up by name so the bundler does not swap in its own require shim.
  await step('isolation', () => ({ process: 'process' in globalThis, require: 'require' in globalThis, module: 'module' in globalThis, apiGroups: Object.keys(api) }))
  await step('settings.get', () => api.settings.get())
  await step('categories.list', async () => (await api.categories.list()).map((c) => `${c.kind}:${c.name}`))
  const lucroCat = (await api.categories.list('lucro')).find((c) => c.name === 'Sites')

  await step('finance.createEntry', () => api.finance.createEntry({ kind: 'lucro', description: 'Site da padaria', amountCents: 150000, date: '2026-12-01', categoryId: lucroCat.id, siteId: null, notes: '=cmd' }))
  await step('finance.createEntry invalid', () => api.finance.createEntry({ kind: 'lucro', description: 'x', amountCents: 0, date: '2026-12-01', categoryId: null, siteId: null, notes: '' }))
  const fx = await step('finance.createFixed', () => api.finance.createFixed({ name: 'Aluguel', amountCents: 100000, dueDay: 31, categoryId: null, startMonth: '2026-01', endMonth: null, notes: '' }))
  await step('finance.setFixedAmount', () => api.finance.setFixedAmount(fx.id, '2026-07', 120000))
  await step('finance.setFixedPaid', () => api.finance.setFixedPaid(fx.id, '2026-11', true))
  await step('finance.summary', async () => (await api.finance.summary('2026-05', '2026-12')).map((m) => `${m.month} fixas=${m.fixasCents} pagas=${m.fixasPagasCents} saldo=${m.saldoCents}`))
  await step('finance.upcomingFixed', () => api.finance.upcomingFixed(31))
  await step('finance.exportCsv', () => api.finance.exportCsv({ type: 'lucros', filter: { from: '2026-12-01', to: '2026-12-31' } }))

  const html = await step('sites.pickHtmlFile', () => api.sites.pickHtmlFile())
  const local = await step('sites.create local', () => api.sites.create({ name: 'Padaria Pão Quente', sourceType: 'file', source: html, clientName: 'Maria', whatsapp: '(11) 91234-5678', priceCents: 150000, deliveryDate: null, notes: '', progress: 'concluido' }))
  const remote = await step('sites.create url', () => api.sites.create({ name: 'Example', sourceType: 'url', source: 'example.com', clientName: 'Fulano', whatsapp: '', priceCents: null, deliveryDate: null, notes: '', progress: 'em_desenvolvimento' }))
  await step('sites.create bad phone', () => api.sites.create({ name: 'X', sourceType: 'url', source: '', clientName: '', whatsapp: '9123', priceCents: null, deliveryDate: null, notes: '', progress: 'em_desenvolvimento' }))
  await step('sites.create bad url', () => api.sites.create({ name: 'X', sourceType: 'url', source: 'javascript:alert(1)', clientName: '', whatsapp: '', priceCents: null, deliveryDate: null, notes: '', progress: 'em_desenvolvimento' }))

  const localDone = await step('capture local', () => waitPreview(local.id))
  if (localDone && localDone.previewUrl) await step('capture local image', () => loadImage(localDone.previewUrl))
  const remoteDone = await step('capture url', () => waitPreview(remote.id))
  if (remoteDone && remoteDone.previewUrl) await step('capture url image', () => loadImage(remoteDone.previewUrl))
  await step('sites.capturePreview', async () => {
    const s = await api.sites.capturePreview(local.id)
    return { previewState: s.previewState, previewKind: s.previewKind, previewUrl: s.previewUrl }
  })
  const bad = await step('sites.create unreachable', () => api.sites.create({ name: 'Fora do ar', sourceType: 'url', source: 'https://nao-existe.invalid', clientName: '', whatsapp: '', priceCents: null, deliveryDate: null, notes: '', progress: 'em_desenvolvimento' }))
  await step('capture unreachable', async () => {
    const s = await waitPreview(bad.id)
    return { previewState: s.previewState, previewError: s.previewError }
  })

  await step('sites.uploadPreview broken', () => api.sites.uploadPreview(bad.id))
  await step('sites.uploadPreview webp', async () => {
    const s = await api.sites.uploadPreview(bad.id)
    return { previewState: s.previewState, previewKind: s.previewKind, img: await loadImage(s.previewUrl) }
  })
  await step('sites.uploadPreview cancel', () => api.sites.uploadPreview(bad.id))

  await step('settings.chooseBackgroundImage bright', async () => (await api.settings.chooseBackgroundImage()).background)
  const bg = await step('settings.chooseBackgroundImage dark jpg', async () => (await api.settings.chooseBackgroundImage()).background)
  if (bg) await step('background image loads', () => loadImage(bg.imageUrl))
  await step('settings.update', () => api.settings.update({ background: { blur: 12, dim: 30 }, followUpDays: 5, defaultCountryCode: '+55' }))
  await step('settings.update invalid', () => api.settings.update({ background: { dim: 90 } }))
  await step('app.setTone', () => api.app.setTone('claro'))

  await step('sites.setContactStatus', async () => (await api.sites.setContactStatus(local.id, 'mensagem enviada')).contactStatus)
  await step('sites.setContactStatus clear', async () => (await api.sites.setContactStatus(local.id, null)).contactStatus)
  await step('sites.history', async () => (await api.sites.history(local.id)).map((h) => h.status))
  await step('sites.openWhatsApp', () => api.sites.openWhatsApp(local.id, 'Olá, Maria! Veja o site.'))
  await step('sites.open local', () => api.sites.open(local.id))
  await step('sites.open url', () => api.sites.open(remote.id))
  await step('app.openExternal file', () => api.app.openExternal('file:///C:/Windows/win.ini'))
  await step('data.info', () => api.data.info())
  await step('data.recentActivity', async () => (await api.data.recentActivity(10)).map((a) => `${a.type}|${a.title}|${a.detail}`))
  await step('data.search', async () => (await api.data.search('PAO quente')).map((r) => `${r.type}:${r.route}`))

  await step('permissions', async () => {
    const notification = await Notification.requestPermission()
    let media = 'granted'
    try { await navigator.mediaDevices.getUserMedia({ audio: true }) } catch (e) { media = e.name }
    return { notification, media }
  })
  await step('window.open', () => ({ returned: window.open('https://example.com/popup') === null ? 'null' : 'window' }))
  await step('navigation away', async () => {
    const before = location.href
    location.href = 'https://example.com/navegar'
    await sleep(800)
    return { stayed: location.href === before }
  })

  await step('data.exportBackup', () => api.data.exportBackup())
  await step('finance.createEntry after backup', () => api.finance.createEntry({ kind: 'despesa', description: 'Depois do backup', amountCents: 999, date: '2026-12-01', categoryId: null, siteId: null, notes: '' }))
  await step('data.restoreBackup tampered', () => api.data.restoreBackup())
  await step('entries after tampered restore', async () => (await api.finance.listEntries({})).map((e) => e.description))
  log(`EVENTS ${fmt(events)}`)
  localStorage.setItem('phase', '2')
  await step('data.restoreBackup', () => api.data.restoreBackup())
}

async function phase2() {
  localStorage.removeItem('phase')
  await step('after restore entries', async () => (await api.finance.listEntries({})).map((e) => e.description))
  await step('after restore sites', async () => (await api.sites.list()).map((s) => `${s.name}|${s.previewState}|${s.previewKind}`))
  await step('after restore settings', async () => (await api.settings.get()).background)
  const sites = await api.sites.list()
  const withPreview = sites.find((s) => s.previewUrl)
  if (withPreview) await step('after restore image loads', () => loadImage(withPreview.previewUrl))
  // The harness photographs the real window (native buttons included) when it sees SNAP.
  for (const [tone, color] of [['escuro', '#000'], ['claro', '#fff']]) {
    document.body.style.background = color
    document.body.style.color = tone === 'claro' ? '#000' : '#fff'
    await step(`app.setTone ${tone}`, () => api.app.setTone(tone))
    await sleep(600)
    log(`SNAP ${tone}`)
    await sleep(1500)
  }
  log('HARNESS DONE')
}

if (localStorage.getItem('phase') === '2') phase2()
else phase1().catch((e) => log(`SCENARIO CRASH ${e && e.message}`))
