import { API_MANIFEST, type Api, type ChangeScope, type Site } from '@shared/contract'
import { waLink } from '@shared/phone'

/**
 * The panel opened in a phone's browser has no Electron bridge. This builds the same `window.api` on top of
 * fetch (one POST per method) and an event stream for "data changed". Everything runs on the computer.
 */

const MEDIA_PREFIX = 'app-media://local/'

/** Image addresses come as app-media://local/... and the web server serves them under /media/. */
function rewriteMedia<T>(value: T): T {
  if (typeof value === 'string') return (value.startsWith(MEDIA_PREFIX) ? `/media/${value.slice(MEDIA_PREFIX.length)}` : value) as T
  if (Array.isArray(value)) return value.map(rewriteMedia) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewriteMedia(v)])) as T
  }
  return value
}

const ONLY_ON_COMPUTER = 'Isso só funciona no computador.'

async function call(group: string, method: string, args: unknown[]): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(`/api/${group}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ args }),
      credentials: 'same-origin',
    })
  } catch {
    throw new Error('Sem conexão com o computador. Veja se ele está ligado e com o Painel aberto.')
  }
  if (res.status === 401) {
    location.reload() // the session ended: the server answers with the sign-in page
    throw new Error('Entre com a senha para continuar.')
  }
  let body: { result?: unknown; error?: string } = {}
  try { body = await res.json() } catch { /* handled below */ }
  if (!res.ok) throw new Error(body.error ?? 'Algo deu errado. Tente de novo.')
  return rewriteMedia(body.result ?? undefined)
}

const listeners = new Set<(scope: ChangeScope) => void>()
let source: EventSource | null = null

function ensureStream(): void {
  if (source) return
  source = new EventSource('/api/events')
  source.onmessage = (event) => {
    try {
      const { scope } = JSON.parse(event.data) as { scope: ChangeScope }
      for (const cb of listeners) cb(scope)
    } catch { /* ignore a malformed event */ }
  }
  // After a lost connection the data may have changed meanwhile: reload everything once it is back.
  let wasDown = false
  source.onerror = () => { wasDown = true }
  source.onopen = () => { if (wasDown) { wasDown = false; for (const cb of listeners) cb('all') } }
}

async function findSite(id: number): Promise<Site> {
  const site = ((await call('sites', 'list', [])) as Site[]).find((s) => s.id === id)
  if (!site) throw new Error('Site não encontrado.')
  return site
}

function openLink(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer')
}

/**
 * Opens a tab while the tap is still "fresh" (phones block a window.open that comes after a network wait),
 * then sends it to the URL the server answers with. Throws when the browser blocked the tab, so the caller
 * does not go on as if the link had opened.
 */
async function openLinkAfter(url: () => Promise<string>): Promise<void> {
  const tab = window.open('', '_blank')
  if (!tab) throw new Error('O navegador bloqueou a nova aba. Permita pop-ups para este endereço e tente de novo.')
  try {
    const target = await url()
    tab.opener = null
    tab.location.href = target
  } catch (err) {
    tab.close()
    throw err
  }
}

const local: Record<string, (...args: never[]) => Promise<unknown>> = {
  'app.setTone': async () => undefined,
  'app.openExternal': async (url: string) => { if (/^https?:\/\//i.test(url)) openLink(url) },
  'sites.open': (id: number) => openLinkAfter(async () => {
    const site = await findSite(id)
    if (site.sourceType !== 'url') throw new Error('Um arquivo do computador só abre no computador.')
    return site.source
  }),
  'sites.openWhatsApp': (id: number, message: string) => openLinkAfter(async () => waLink((await findSite(id)).whatsapp, message)),
  'sites.uploadPreview': async () => { throw new Error(ONLY_ON_COMPUTER) },
  'sites.pickHtmlFile': async () => { throw new Error(ONLY_ON_COMPUTER) },
  'settings.chooseBackgroundImage': async () => { throw new Error(ONLY_ON_COMPUTER) },
  'data.openFolder': async () => { throw new Error(ONLY_ON_COMPUTER) },
  'data.exportBackup': async () => { throw new Error(ONLY_ON_COMPUTER) },
  'data.restoreBackup': async () => { throw new Error(ONLY_ON_COMPUTER) },
  'finance.exportCsv': async () => { throw new Error(ONLY_ON_COMPUTER) },
}

/** Installs window.api when the page is not inside the Electron window. */
export function installWebApi(): void {
  const api: Record<string, unknown> = {}
  for (const [group, methods] of Object.entries(API_MANIFEST)) {
    const g: Record<string, unknown> = {}
    for (const method of methods) {
      const handler = local[`${group}.${method}`]
      g[method] = handler ?? ((...args: unknown[]) => call(group, method, args))
    }
    api[group] = g
  }
  api.onChanged = (cb: (scope: ChangeScope) => void) => {
    listeners.add(cb)
    ensureStream()
    return () => { listeners.delete(cb) }
  }
  window.api = api as unknown as Api
  document.documentElement.dataset.platform = 'web'
}

/** The installable app needs a service worker, which browsers allow only on a secure address (https or localhost). */
export function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined)
  }
}
