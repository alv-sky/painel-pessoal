import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChangeScope } from '@shared/contract'
import { CaptureError } from '../../src/main/sites/capture'
import { PreviewService } from '../../src/main/sites/previews'
import { mediaPath } from '../../src/main/media/mediaFiles'
import { createSite, getSite, MISSING_PREVIEW_FILE, setPreviewFile, updateSite } from '../../src/main/sites/sites'
import { makeStore, siteInput } from './helpers'

interface FakeCapture { source: string; out: string; succeed: () => void; failWith: (e: Error) => void }
const fake = vi.hoisted(() => ({ calls: [] as FakeCapture[] }))

vi.mock('electron', () => ({ BrowserWindow: class {}, nativeImage: {}, session: {} }))
vi.mock('../../src/main/sites/capture', () => ({
  CaptureError: class CaptureError extends Error {},
  captureToFile: (_type: string, source: string, out: string) =>
    new Promise<void>((resolve, reject) => {
      fake.calls.push({ source, out, succeed: () => { writeFileSync(out, 'jpg'); resolve() }, failWith: reject })
    }),
}))

let t: ReturnType<typeof makeStore>
let emitted: ChangeScope[]
let previews: PreviewService
beforeEach(() => {
  t = makeStore()
  emitted = []
  fake.calls.length = 0
  previews = new PreviewService(t.store, (s) => emitted.push(s))
})
afterEach(() => t.cleanup())

const newSite = (source = 'https://a.com.br') => createSite(t.core, siteInput({ source }), '55').site
const calls = (n: number) => vi.waitFor(() => expect(fake.calls).toHaveLength(n))

describe('preview captures', () => {
  it('saves a capture and signals start and end with a sites change', async () => {
    const site = newSite()
    const done = previews.capture(site.id)
    await calls(1)
    expect(getSite(t.core, site.id).previewState).toBe('capturing')
    fake.calls[0]!.succeed()
    const result = await done
    expect(result).toMatchObject({ previewState: 'ok', previewKind: 'captura', previewError: null })
    expect(result.previewUrl).toMatch(/^app-media:\/\/local\/previews\/site-\d+-/)
    expect(existsSync(fake.calls[0]!.out)).toBe(true)
    expect(emitted).toEqual(['sites', 'sites'])
  })

  it('stores the pt-BR reason of a failure, and a generic one for unexpected errors', async () => {
    const a = newSite()
    const b = newSite('https://b.com.br')
    const pa = previews.capture(a.id)
    const pb = previews.capture(b.id)
    await calls(2)
    fake.calls[0]!.failWith(new CaptureError('Sem conexão com a internet.'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fake.calls[1]!.failWith(new Error('boom'))
    expect(await pa).toMatchObject({ previewState: 'failed', previewError: 'Sem conexão com a internet.', previewUrl: null })
    expect((await pb).previewError).toMatch(/Não foi possível capturar a prévia/)
    vi.restoreAllMocks()
  })

  it('runs one capture per site and address, and at most two at a time', async () => {
    const a = newSite()
    const p1 = previews.capture(a.id)
    const p2 = previews.capture(a.id)
    const b = newSite('https://b.com.br')
    const c = newSite('https://c.com.br')
    const pb = previews.capture(b.id)
    const pc = previews.capture(c.id)
    await calls(2)
    await new Promise((r) => setTimeout(r, 30))
    expect(fake.calls.map((x) => x.source)).toEqual(['https://a.com.br', 'https://b.com.br'])
    fake.calls[0]!.succeed()
    await calls(3)
    expect(fake.calls[2]!.source).toBe('https://c.com.br')
    fake.calls[1]!.succeed()
    fake.calls[2]!.succeed()
    const [r1, r2] = await Promise.all([p1, p2, pb, pc])
    expect(r1!.previewUrl).toBe(r2!.previewUrl)
  })

  it('a newer address wins over a capture still running for the old one', async () => {
    const site = newSite('https://velho.com.br')
    const old = previews.capture(site.id)
    await calls(1)
    updateSite(t.core, site.id, siteInput({ source: 'https://novo.com.br' }), '55')
    const fresh = previews.capture(site.id)
    await calls(2)
    fake.calls[0]!.succeed()
    fake.calls[1]!.succeed()
    const [a, b] = await Promise.all([old, fresh])
    expect(a.previewUrl).toBe(b.previewUrl)
    expect(existsSync(fake.calls[0]!.out)).toBe(false)
    expect(existsSync(fake.calls[1]!.out)).toBe(true)
  })

  it('throws away results after cancel or a restore', async () => {
    const site = newSite()
    const p = previews.capture(site.id)
    await calls(1)
    previews.cancel(site.id)
    expect(getSite(t.core, site.id).previewState).toBe('none')
    fake.calls[0]!.succeed()
    expect((await p).previewState).toBe('none')
    expect(existsSync(fake.calls[0]!.out)).toBe(false)

    const q = previews.capture(site.id)
    await calls(2)
    previews.reset()
    fake.calls[1]!.succeed()
    await expect(q).rejects.toThrow('Os dados foram substituídos')
    expect(existsSync(fake.calls[1]!.out)).toBe(false)
  })

  it('does not leave a site in "capturing" when the address of an uploaded preview changes mid-capture', async () => {
    const site = newSite('https://a.com.br')
    writeFileSync(mediaPath(t.core.paths.mediaDir, 'previews/minha.png'), 'png')
    setPreviewFile(t.core, site.id, 'previews/minha.png', 'upload')
    const p = previews.capture(site.id) // "Atualizar prévia" on a site whose preview is an upload
    await calls(1)
    const r = updateSite(t.core, site.id, siteInput({ source: 'https://b.com.br' }), '55')
    expect(r).toMatchObject({ capture: false, addressChanged: true })
    previews.cancel(site.id) // what the sites.update handler does in this case
    expect(getSite(t.core, site.id)).toMatchObject({ previewState: 'ok', previewKind: 'upload' })
    fake.calls[0]!.succeed()
    expect((await p).previewKind).toBe('upload')
  })

  it('keeps showing an uploaded image when "Atualizar prévia" fails, and replaces it only when a capture works', async () => {
    const site = newSite('https://cliente.com.br')
    writeFileSync(mediaPath(t.core.paths.mediaDir, 'previews/upload-1-abc.png'), 'png')
    setPreviewFile(t.core, site.id, 'previews/upload-1-abc.png', 'upload')
    const uploadUrl = getSite(t.core, site.id).previewUrl
    expect(uploadUrl).toMatch(/upload-1-abc\.png/)

    const first = previews.capture(site.id)
    await calls(1)
    // While it runs, the image is still there to show under the loading state.
    expect(getSite(t.core, site.id)).toMatchObject({ previewState: 'capturing', previewUrl: uploadUrl, previewKind: 'upload' })
    fake.calls[0]!.failWith(new CaptureError('Sem conexão com a internet.'))
    expect(await first).toMatchObject({ previewState: 'failed', previewError: 'Sem conexão com a internet.', previewUrl: uploadUrl, previewKind: 'upload' })
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'previews/upload-1-abc.png'))).toBe(true)

    const second = previews.capture(site.id)
    await calls(2)
    fake.calls[1]!.succeed()
    expect(await second).toMatchObject({ previewState: 'ok', previewKind: 'captura', previewError: null })
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'previews/upload-1-abc.png'))).toBe(false)
  })

  it('reports a missing image file as a failure without an image', () => {
    const site = newSite()
    writeFileSync(mediaPath(t.core.paths.mediaDir, 'previews/sumiu.jpg'), 'jpg')
    setPreviewFile(t.core, site.id, 'previews/sumiu.jpg', 'captura')
    rmSync(mediaPath(t.core.paths.mediaDir, 'previews/sumiu.jpg'))
    expect(getSite(t.core, site.id)).toMatchObject({ previewState: 'failed', previewError: MISSING_PREVIEW_FILE, previewUrl: null, previewKind: null })
  })

  it('never throws from a background start, even for a missing site or address', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => previews.startInBackground(999)).not.toThrow()
    const noAddress = newSite('')
    expect(() => previews.startInBackground(noAddress.id)).not.toThrow()
    await expect(previews.capture(noAddress.id)).rejects.toThrow('Informe o endereço do site')
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2))
    spy.mockRestore()
  })

  it('after stop (the app quits), a capture that ends writes nothing, keeps no file and logs nothing', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const ok = newSite()
    const broken = newSite('https://b.com.br')
    previews.startInBackground(ok.id)
    previews.startInBackground(broken.id)
    await calls(2)
    previews.stop()
    t.store.close()
    fake.calls[0]!.succeed()
    fake.calls[1]!.failWith(new Error('Object has been destroyed'))
    await vi.waitFor(() => expect(existsSync(fake.calls[0]!.out)).toBe(false))
    await new Promise((r) => setTimeout(r, 20))
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})
