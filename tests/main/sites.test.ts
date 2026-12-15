import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { STATUS_MENSAGEM_ENVIADA, STATUS_PROPOSTA_ACEITA, STATUS_PROPOSTA_NEGADA } from '@shared/contract'
import { mediaPath } from '../../src/main/media/mediaFiles'
import { normalizeUrl } from '../../src/main/sites/source'
import {
  createSite, failInterruptedCaptures, getSite, INTERRUPTED_CAPTURE, listSites, markCapturing, MISSING_PREVIEW_FILE, removePreview, removeSite,
  setContactStatus, setPreviewFailed, setPreviewFile, setProgress, statusHistory, updateSite,
} from '../../src/main/sites/sites'
import { makeStore, siteInput } from './helpers'

let t: ReturnType<typeof makeStore>
beforeEach(() => { t = makeStore() })
afterEach(() => t.cleanup())

const create = (over = {}) => createSite(t.core, siteInput(over), '55')

describe('site fields', () => {
  it('normalises WhatsApp with the default country code, allows empty and rejects invalid', () => {
    expect(create().site.whatsapp).toBe('+5511912345678')
    expect(create({ whatsapp: '' }).site.whatsapp).toBe('')
    expect(createSite(t.core, siteInput({ whatsapp: '912 345 678' }), '351').site.whatsapp).toBe('+351912345678')
    expect(() => create({ whatsapp: '91234-5678' })).toThrow('Inclua o DDD')
    expect(() => create({ whatsapp: 'whats' })).toThrow('Use apenas números')
  })

  it('accepts only http(s) addresses and adds https:// when missing', () => {
    expect(normalizeUrl('padaria.com.br')).toBe('https://padaria.com.br')
    expect(normalizeUrl('  http://padaria.com.br/menu ')).toBe('http://padaria.com.br/menu')
    expect(normalizeUrl('localhost:5173')).toBe('https://localhost:5173')
    expect(normalizeUrl('')).toBe('')
    expect(() => normalizeUrl('javascript:alert(1)')).toThrow('http:// ou https://')
    expect(() => normalizeUrl('file:///C:/site/index.html')).toThrow('http:// ou https://')
    expect(() => normalizeUrl('ftp://padaria.com.br')).toThrow('http:// ou https://')
    expect(() => normalizeUrl('padaria .com.br')).toThrow('espaços')
    const site = create({ source: 'padaria.com.br' }).site
    expect(site.source).toBe('https://padaria.com.br')
  })

  it('accepts only an existing .html or .htm file as a local source', () => {
    const html = join(t.dir, 'site', 'index.html')
    mkdirSync(join(t.dir, 'site'))
    writeFileSync(html, '<h1>oi</h1>')
    writeFileSync(join(t.dir, 'site', 'nota.txt'), 'x')
    expect(create({ sourceType: 'file', source: html }).site.source).toBe(html)
    expect(() => create({ sourceType: 'file', source: join(t.dir, 'site', 'nota.txt') })).toThrow('.html ou .htm')
    expect(() => create({ sourceType: 'file', source: join(t.dir, 'site', 'outro.html') })).toThrow('Arquivo HTML não encontrado.')
    expect(() => create({ sourceType: 'file', source: 'site/index.html' })).toThrow('Escolha o arquivo HTML')
  })

  it('lists newest first and starts a capture only when there is an address', () => {
    const a = create({ name: 'A' })
    t.tick()
    const b = create({ name: 'B', source: 'https://b.com.br' })
    expect(a.capture).toBe(false)
    expect(a.site.previewState).toBe('none')
    expect(b.capture).toBe(true)
    expect(b.site.previewState).toBe('capturing')
    expect(listSites(t.core).map((s) => s.name)).toEqual(['B', 'A'])
  })
})

describe('contact status', () => {
  it('saves every set, change and clear in the history with its date', () => {
    const { site } = create()
    t.tick()
    const s1 = setContactStatus(t.core, site.id, STATUS_MENSAGEM_ENVIADA)
    expect(s1.contactStatus).toBe('mensagem enviada')
    expect(s1.contactStatusAt).toBe(t.core.now().toISOString())
    t.tick()
    setContactStatus(t.core, site.id, STATUS_PROPOSTA_NEGADA)
    t.tick()
    const cleared = setContactStatus(t.core, site.id, null)
    expect(cleared.contactStatus).toBeNull()
    expect(cleared.contactStatusAt).toBe(t.core.now().toISOString())
    t.tick()
    setContactStatus(t.core, site.id, STATUS_PROPOSTA_ACEITA)

    const history = statusHistory(t.core, site.id)
    expect(history.map((h) => h.status)).toEqual(['proposta aceita', null, 'proposta negada', 'mensagem enviada'])
    expect(history[0]!.at > history[1]!.at).toBe(true)
  })

  it('clearing a site without status records nothing; repeating a status is recorded', () => {
    const { site } = create()
    setContactStatus(t.core, site.id, null)
    expect(statusHistory(t.core, site.id)).toEqual([])
    setContactStatus(t.core, site.id, STATUS_MENSAGEM_ENVIADA)
    t.tick()
    setContactStatus(t.core, site.id, STATUS_MENSAGEM_ENVIADA)
    expect(statusHistory(t.core, site.id)).toHaveLength(2)
  })

  it('keeps progress separate from contact status', () => {
    const { site } = create()
    setContactStatus(t.core, site.id, STATUS_MENSAGEM_ENVIADA)
    const done = setProgress(t.core, site.id, 'concluido')
    expect(done).toMatchObject({ progress: 'concluido', contactStatus: 'mensagem enviada' })
  })

  it('deleting a site removes its history', () => {
    const { site } = create()
    setContactStatus(t.core, site.id, STATUS_MENSAGEM_ENVIADA)
    removeSite(t.core, site.id)
    expect(() => statusHistory(t.core, site.id)).toThrow('Site não encontrado.')
    expect(t.core.db.prepare('SELECT COUNT(*) AS n FROM status_events').get()).toEqual(expect.objectContaining({ n: 0 }))
  })
})

describe('preview state', () => {
  const writePreview = (rel: string) => writeFileSync(mediaPath(t.core.paths.mediaDir, rel), 'jpg')

  it('exposes an app-media URL with a cache-busting query only when the file exists', () => {
    const { site } = create({ source: 'https://a.com.br' })
    writePreview('previews/a.jpg')
    setPreviewFile(t.core, site.id, 'previews/a.jpg', 'captura')
    const ok = getSite(t.core, site.id)
    expect(ok.previewState).toBe('ok')
    expect(ok.previewKind).toBe('captura')
    expect(ok.previewUrl).toMatch(/^app-media:\/\/local\/previews\/a\.jpg\?v=\d+$/)

    t.tick()
    writePreview('previews/b.jpg')
    expect(setPreviewFile(t.core, site.id, 'previews/b.jpg', 'captura')).toBe('previews/a.jpg')
    expect(getSite(t.core, site.id).previewUrl).not.toBe(ok.previewUrl)

    const missing = create({ source: 'https://c.com.br' }).site
    setPreviewFile(t.core, missing.id, 'previews/nao-existe.jpg', 'upload')
    expect(getSite(t.core, missing.id)).toMatchObject({ previewState: 'failed', previewUrl: null, previewError: MISSING_PREVIEW_FILE })
  })

  it('marks captures interrupted by a restart as failed', () => {
    const a = create({ source: 'https://a.com.br' }).site
    const b = create({ source: 'https://b.com.br' }).site
    setPreviewFailed(t.core, b.id, 'Sem conexão com a internet.')
    expect(failInterruptedCaptures(t.core)).toBe(1)
    expect(getSite(t.core, a.id)).toMatchObject({ previewState: 'failed', previewError: INTERRUPTED_CAPTURE, previewUrl: null })
    expect(getSite(t.core, b.id).previewError).toBe('Sem conexão com a internet.')
  })

  it('re-captures when the address changes, unless the preview is an upload', () => {
    const { site } = create({ source: 'https://a.com.br' })
    writePreview('previews/cap.jpg')
    setPreviewFile(t.core, site.id, 'previews/cap.jpg', 'captura')
    const same = updateSite(t.core, site.id, siteInput({ source: 'https://a.com.br', notes: 'nova nota' }), '55')
    expect(same).toMatchObject({ capture: false, addressChanged: false })
    const moved = updateSite(t.core, site.id, siteInput({ source: 'https://b.com.br' }), '55')
    expect(moved.capture).toBe(true)
    expect(moved.site.previewState).toBe('capturing')

    writePreview('previews/up.jpg')
    setPreviewFile(t.core, site.id, 'previews/up.jpg', 'upload')
    const kept = updateSite(t.core, site.id, siteInput({ source: 'https://c.com.br' }), '55')
    expect(kept).toMatchObject({ capture: false, addressChanged: true })
    expect(kept.site).toMatchObject({ previewState: 'ok', previewKind: 'upload' })
  })

  it('removing the address drops a captured preview and its file', () => {
    const { site } = create({ source: 'https://a.com.br' })
    writePreview('previews/cap.jpg')
    setPreviewFile(t.core, site.id, 'previews/cap.jpg', 'captura')
    const r = updateSite(t.core, site.id, siteInput({ source: '' }), '55')
    expect(r.site.previewState).toBe('none')
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'previews/cap.jpg'))).toBe(false)
  })

  it('removePreview and removeSite delete the image file', () => {
    const a = create({ source: 'https://a.com.br' }).site
    writePreview('previews/a.jpg')
    setPreviewFile(t.core, a.id, 'previews/a.jpg', 'upload')
    expect(removePreview(t.core, a.id)).toMatchObject({ previewState: 'none', previewUrl: null, previewKind: null })
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'previews/a.jpg'))).toBe(false)

    writePreview('previews/b.jpg')
    setPreviewFile(t.core, a.id, 'previews/b.jpg', 'captura')
    markCapturing(t.core, a.id)
    removeSite(t.core, a.id)
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'previews/b.jpg'))).toBe(false)
  })
})
