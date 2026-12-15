import { rmSync, writeFileSync } from 'node:fs'
import type { ChangeScope, Site } from '@shared/contract'
import { fail } from '../core/errors'
import type { Store } from '../core/store'
import { deleteMedia, mediaPath, newMediaName } from '../media/mediaFiles'
import { inspectImageFile } from '../media/images'
import { CaptureError, captureToFile } from './capture'
import { findSiteRow, getSite, markCapturing, setPreviewFailed, setPreviewFile, settleCancelledCapture, siteRow } from './sites'

const MAX_CONCURRENT = 2
const GENERIC_FAILURE = 'Não foi possível capturar a prévia. Tente de novo ou envie uma imagem.'

interface Running { gen: number; type: 'url' | 'file'; source: string; promise: Promise<Site> }

/**
 * Runs preview captures in the background, at most two at a time.
 * Progress is signalled through the site itself: previewState 'capturing' while it runs, then 'ok' or 'failed',
 * each step followed by CHANGED_EVENT 'sites'. A newer capture or an upload for the same site wins over an older one.
 */
export class PreviewService {
  private generation = new Map<number, number>()
  private running = new Map<number, Running>()
  private epoch = 0
  private slots = MAX_CONCURRENT
  private waiting: Array<() => void> = []

  constructor(private store: Store, private emit: (scope: ChangeScope) => void) {}

  /** Set when the app quits: captures cut short then are dropped quietly (the next start marks them failed). */
  private stopped = false

  /** Starts a capture without waiting for it (after a save). Never throws. */
  startInBackground(id: number): void {
    this.capture(id).catch((err) => { if (!this.stopped) console.error('[preview] background capture failed:', err) })
  }

  /** The app is quitting and the database is about to close: running captures must not write any more. */
  stop(): void {
    this.stopped = true
  }

  /**
   * Resolves with the site in state 'ok' or 'failed'. Rejects only when the site does not exist or has no address.
   * Async so that even those errors become a rejection: startInBackground must never throw into a save.
   */
  async capture(id: number): Promise<Site> {
    const core = this.store.core
    const row = siteRow(core, id)
    if (!row.source) fail('Informe o endereço do site antes de atualizar a prévia.')
    const current = this.running.get(id)
    if (current && current.type === row.source_type && current.source === row.source) return current.promise

    const gen = (this.generation.get(id) ?? 0) + 1
    this.generation.set(id, gen)
    markCapturing(core, id)
    this.emit('sites')
    const promise = this.run(id, gen, row.source_type, row.source)
    this.running.set(id, { gen, type: row.source_type, source: row.source, promise })
    return promise
  }

  /** Uses an image chosen by the user as the preview; any capture still running for the site is discarded. */
  async upload(id: number, file: string): Promise<Site> {
    siteRow(this.store.core, id)
    const { bytes, info } = await inspectImageFile(file)
    this.cancel(id)
    const core = this.store.core
    const rel = `previews/${newMediaName(`upload-${id}`, info.format)}`
    const target = mediaPath(core.paths.mediaDir, rel)
    try {
      // Write the bytes that were checked, not the file again: it could have changed in between.
      writeFileSync(target, bytes)
      if (!findSiteRow(core, id)) fail('Site não encontrado.')
      deleteMedia(core.paths.mediaDir, setPreviewFile(core, id, rel, 'upload'))
    } catch (err) {
      rmSync(target, { force: true })
      throw err
    }
    return getSite(core, id)
  }

  /** Forget running captures for a site (their results are thrown away) and leave it out of 'capturing'. */
  cancel(id: number): void {
    this.generation.set(id, (this.generation.get(id) ?? 0) + 1)
    this.running.delete(id)
    settleCancelledCapture(this.store.core, id)
  }

  /** After a restore: every running capture belongs to the old data. */
  reset(): void {
    this.epoch++
    this.generation.clear()
    this.running.clear()
  }

  private async withSlot<T>(fn: () => Promise<T>): Promise<T> {
    if (this.slots === 0) await new Promise<void>((resolve) => this.waiting.push(resolve))
    else this.slots--
    try {
      return await fn()
    } finally {
      const next = this.waiting.shift()
      if (next) next()
      else this.slots++
    }
  }

  private async run(id: number, gen: number, type: 'url' | 'file', source: string): Promise<Site> {
    const epoch = this.epoch
    const mediaDir = this.store.core.paths.mediaDir
    const rel = `previews/${newMediaName(`site-${id}`, 'jpg')}`
    const file = mediaPath(mediaDir, rel)
    let error: string | null = null
    try {
      await this.withSlot(() => captureToFile(type, source, file))
    } catch (err) {
      error = err instanceof CaptureError ? err.message : GENERIC_FAILURE
      if (!(err instanceof CaptureError) && !this.stopped) console.error('[preview] capture error:', err)
    }

    if (this.stopped) {
      rmSync(file, { force: true })
      fail('O app foi fechado durante a captura.')
    }
    const core = this.store.core
    const superseded = epoch !== this.epoch || this.generation.get(id) !== gen || !findSiteRow(core, id)
    if (superseded) {
      rmSync(file, { force: true })
      if (epoch !== this.epoch) fail('Os dados foram substituídos durante a captura.')
      const newer = this.running.get(id)
      return newer ? newer.promise : getSite(core, id)
    }
    this.running.delete(id)
    if (error) setPreviewFailed(core, id, error)
    else deleteMedia(core.paths.mediaDir, setPreviewFile(core, id, rel, 'captura'))
    this.emit('sites')
    return getSite(core, id)
  }
}
