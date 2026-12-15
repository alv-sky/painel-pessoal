import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_MANIFEST, channelFor, type ChangeScope } from '@shared/contract'
import type { MainContext } from '../../src/main/ipc/context'
import { createHandlers } from '../../src/main/ipc/handlers'
import { assertHandlersMatchManifest, registerIpc } from '../../src/main/ipc/register'
import type { PreviewService } from '../../src/main/sites/previews'
import { entry, makeStore, siteInput } from './helpers'

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>(),
  openExternal: vi.fn(async (_url: string) => {}),
  openPath: vi.fn(async (_path: string) => ''),
}))

vi.mock('electron', () => ({
  ipcMain: { handle: (channel: string, fn: (event: unknown, ...args: unknown[]) => Promise<unknown>) => electron.handlers.set(channel, fn) },
  shell: { openExternal: electron.openExternal, openPath: electron.openPath },
  app: { getPath: () => '' },
  dialog: {},
  BrowserWindow: class {},
  nativeImage: {},
  session: {},
  protocol: {},
}))

let t: ReturnType<typeof makeStore>
let emitted: ChangeScope[]
let previews: { startInBackground: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn> }

const trusted = { trusted: true }
const call = (group: string, method: string, ...args: unknown[]) => electron.handlers.get(channelFor(group, method))!(trusted, ...args)

beforeEach(() => {
  t = makeStore()
  emitted = []
  electron.handlers.clear()
  electron.openExternal.mockClear()
  previews = { startInBackground: vi.fn(), cancel: vi.fn() }
  const ctx: MainContext = {
    store: t.store,
    core: () => t.store.core,
    window: () => null,
    emit: (s) => emitted.push(s),
    previews: previews as unknown as PreviewService,
    appVersion: '1.0.0',
    setTone: vi.fn(),
    web: {} as unknown as MainContext['web'],
  }
  registerIpc(createHandlers(ctx), { isTrustedSender: (e) => (e as unknown as typeof trusted).trusted === true, emit: ctx.emit })
})
afterEach(() => t.cleanup())

describe('registration', () => {
  it('registers exactly one handler per method of API_MANIFEST', () => {
    const expected = Object.entries(API_MANIFEST).flatMap(([g, methods]) => methods.map((m) => channelFor(g, m)))
    expect([...electron.handlers.keys()].sort()).toEqual(expected.sort())
    expect(expected).toHaveLength(52)
  })

  it('fails at startup when a handler is missing or extra', () => {
    const ctx = { core: () => t.store.core } as unknown as MainContext
    const handlers = createHandlers(ctx)
    expect(() => assertHandlersMatchManifest(handlers)).not.toThrow()
    const { search: _search, ...dataWithoutSearch } = handlers.data
    expect(() => assertHandlersMatchManifest({ ...handlers, data: dataWithoutSearch as typeof handlers.data })).toThrow('missing data.search')
    expect(() => assertHandlersMatchManifest({ ...handlers, app: { ...handlers.app, hack: handlers.app.setTone } as typeof handlers.app })).toThrow('extra app.hack')
  })

  it('rejects calls from anything but the app window', async () => {
    const fn = electron.handlers.get(channelFor('finance', 'listEntries'))!
    await expect(fn({ trusted: false }, {})).rejects.toThrow('Acesso negado.')
  })
})

describe('validation in main', () => {
  it('rejects bad arguments with short pt-BR messages', async () => {
    await expect(call('finance', 'createEntry', entry({ amountCents: 0 }))).rejects.toThrow('Informe um valor maior que zero.')
    await expect(call('finance', 'createEntry', entry({ amountCents: 12.5 }))).rejects.toThrow('Informe um valor maior que zero.')
    await expect(call('finance', 'createEntry', entry({ description: '  ' }))).rejects.toThrow('Informe a descrição.')
    await expect(call('finance', 'createEntry', entry({ date: '31/12/2026' }))).rejects.toThrow('Data inválida.')
    await expect(call('finance', 'deleteEntry', '1')).rejects.toThrow('Dados inválidos.')
    await expect(call('finance', 'deleteEntry', 1, 2)).rejects.toThrow('Dados inválidos.')
    await expect(call('finance', 'summary', '2026-12', '2026-01')).rejects.toThrow('O mês inicial deve vir antes do final.')
    await expect(call('finance', 'fixedOccurrences', '2026-13')).rejects.toThrow('Mês inválido.')
    await expect(call('settings', 'update', { background: { blur: 41 } })).rejects.toThrow('O desfoque vai de 0 a 40.')
    await expect(call('settings', 'update', { followUpDays: 0 })).rejects.toThrow('1 a 60 dias')
    await expect(call('settings', 'update', { defaultCountryCode: '0055' })).rejects.toThrow('código do país')
    await expect(call('settings', 'update', { messageTemplate: 'x'.repeat(2001) })).rejects.toThrow('2000 caracteres')
    await expect(call('sites', 'setContactStatus', 1, 'Mensagem enviada')).rejects.toThrow('Dados inválidos.')
    await expect(call('data', 'recentActivity', 1000)).rejects.toThrow('Dados inválidos.')
  })

  it('accepts optional arguments and strips unknown fields', async () => {
    await expect(call('categories', 'list')).resolves.toHaveLength(11)
    const e = (await call('finance', 'createEntry', { ...entry(), id: 99, hack: true })) as { id: number }
    expect(e.id).toBe(1)
    const s = (await call('settings', 'update', { defaultCountryCode: '+351' })) as { defaultCountryCode: string }
    expect(s.defaultCountryCode).toBe('351')
    // Despesas fixas: the filter is optional everywhere.
    await expect(call('finance', 'listFixed')).resolves.toEqual([])
    await expect(call('finance', 'listFixed', { text: 'luz' })).resolves.toEqual([])
    await expect(call('finance', 'fixedOccurrences', '2026-12')).resolves.toEqual([])
    await expect(call('finance', 'fixedOccurrences', '2026-12', { categoryId: 1, text: 'luz' })).resolves.toEqual([])
    await expect(call('finance', 'fixedOccurrences', '2026-12', { categoryId: 'x' })).rejects.toThrow('Dados inválidos.')
    await expect(call('finance', 'listFixed', { text: 'x'.repeat(201) })).rejects.toThrow('Texto de busca muito longo.')
    await expect(call('finance', 'exportCsv', { type: 'fixas', month: '2026-12', filter: { categoryId: 0 } })).rejects.toThrow('Dados inválidos.')
  })

  it('hides unexpected errors behind a generic message', async () => {
    t.store.close()
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(call('finance', 'listEntries', {})).rejects.toThrow('Algo deu errado. Tente de novo.')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
})

describe('change events', () => {
  it('sends the right scopes after mutations only', async () => {
    await call('finance', 'listEntries', {})
    expect(emitted).toEqual([])
    await call('finance', 'createEntry', entry())
    expect(emitted).toEqual(['finance'])
    const cat = (await call('categories', 'create', 'lucro', 'Consultoria')) as { id: number }
    await call('categories', 'rename', cat.id, 'Consultorias')
    expect(emitted).toEqual(['finance', 'categories', 'categories', 'finance'])
    emitted.length = 0
    await expect(call('finance', 'deleteEntry', 999)).rejects.toThrow('Lançamento não encontrado.')
    expect(emitted).toEqual([])
  })

  it('starts a background capture for a site with an address and never waits for it', async () => {
    const a = (await call('sites', 'create', siteInput())) as { id: number; previewState: string }
    expect(previews.startInBackground).not.toHaveBeenCalled()
    const b = (await call('sites', 'create', siteInput({ source: 'padaria.com.br' }))) as { id: number; previewState: string }
    expect(b.previewState).toBe('capturing')
    expect(previews.startInBackground).toHaveBeenCalledWith(b.id)
    await call('sites', 'update', a.id, siteInput({ source: '' }))
    expect(previews.startInBackground).toHaveBeenCalledTimes(1)
    await call('sites', 'remove', b.id)
    expect(previews.cancel).toHaveBeenCalledWith(b.id)
    expect(emitted).toEqual(['sites', 'sites', 'sites', 'sites', 'finance'])
  })
})

describe('opening things outside the app', () => {
  it('opens WhatsApp with the stored number and message and changes no status', async () => {
    const site = (await call('sites', 'create', siteInput({ whatsapp: '(11) 91234-5678' }))) as { id: number }
    emitted.length = 0
    await call('sites', 'openWhatsApp', site.id, 'Olá, Maria! Veja: https://padaria.com.br')
    expect(electron.openExternal).toHaveBeenCalledWith('https://wa.me/5511912345678?text=Ol%C3%A1%2C%20Maria!%20Veja%3A%20https%3A%2F%2Fpadaria.com.br')
    const [after] = (await call('sites', 'list')) as { contactStatus: string | null }[]
    expect(after!.contactStatus).toBeNull()
    expect(emitted).toEqual([])
    const noPhone = (await call('sites', 'create', siteInput({ whatsapp: '' }))) as { id: number }
    await expect(call('sites', 'openWhatsApp', noPhone.id, 'oi')).rejects.toThrow('não tem número de WhatsApp')
  })

  it('opens only http(s) links', async () => {
    await call('app', 'openExternal', 'https://21st.dev')
    expect(electron.openExternal).toHaveBeenCalledWith('https://21st.dev')
    await expect(call('app', 'openExternal', 'file:///C:/Windows/system32/calc.exe')).rejects.toThrow('http ou https')
    await expect(call('app', 'openExternal', 'javascript:alert(1)')).rejects.toThrow('http ou https')
    const site = (await call('sites', 'create', siteInput({ source: 'padaria.com.br' }))) as { id: number }
    await call('sites', 'open', site.id)
    expect(electron.openExternal).toHaveBeenLastCalledWith('https://padaria.com.br')
  })
})
