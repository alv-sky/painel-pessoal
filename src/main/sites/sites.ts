import { existsSync } from 'node:fs'
import type { ContactStatus, PreviewState, Site, SiteInput, SiteProgress, StatusEvent } from '@shared/contract'
import { isISODate } from '@shared/dates'
import { isValidCents } from '@shared/money'
import { normalizeWhatsApp } from '@shared/phone'
import type { Core } from '../core/core'
import { fail } from '../core/errors'
import { cleanName, cleanNotes } from '../core/text'
import { all, one, run, tx } from '../db/sql'
import { deleteMedia, mediaPath, mediaUrl } from '../media/mediaFiles'
import { normalizeSource } from './source'

export interface SiteRow {
  id: number
  name: string
  source_type: 'url' | 'file'
  source: string
  project_folder: string
  client_name: string
  whatsapp: string
  price_cents: number | null
  delivery_date: string | null
  notes: string
  progress: SiteProgress
  completed_at: string | null
  contact_status: ContactStatus | null
  contact_status_at: string | null
  preview_state: PreviewState
  preview_file: string | null
  preview_kind: 'captura' | 'upload' | null
  preview_error: string | null
  preview_at: string | null
  created_at: string
  updated_at: string
}

export const MISSING_PREVIEW_FILE = 'O arquivo da prévia não foi encontrado. Atualize a prévia ou envie uma imagem.'
export const INTERRUPTED_CAPTURE = 'A captura foi interrompida. Clique em "Atualizar prévia" para tentar de novo.'

function toSite(core: Core, r: SiteRow): Site {
  let state = r.preview_state
  let error = r.preview_error
  // The image kept for the site is shown in every state: a capture that is running or failed does not hide it.
  const file = r.preview_file && existsSync(mediaPath(core.paths.mediaDir, r.preview_file)) ? r.preview_file : null
  const url = file ? mediaUrl(file, String(Date.parse(r.preview_at ?? r.updated_at) || 0)) : null
  if (state === 'ok' && !file) {
    state = 'failed'
    error = MISSING_PREVIEW_FILE
  }
  return {
    id: r.id,
    name: r.name,
    sourceType: r.source_type,
    source: r.source,
    projectFolder: r.project_folder,
    clientName: r.client_name,
    whatsapp: r.whatsapp,
    priceCents: r.price_cents,
    deliveryDate: r.delivery_date,
    notes: r.notes,
    progress: r.progress,
    contactStatus: r.contact_status,
    contactStatusAt: r.contact_status_at,
    previewState: state,
    previewUrl: url,
    previewKind: file ? r.preview_kind : null,
    previewError: state === 'failed' ? error : null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

export function siteRow(core: Core, id: number): SiteRow {
  const row = one<SiteRow>(core.db, 'SELECT * FROM sites WHERE id = $id', { id })
  if (!row) fail('Site não encontrado.')
  return row
}

export function findSiteRow(core: Core, id: number): SiteRow | undefined {
  return one<SiteRow>(core.db, 'SELECT * FROM sites WHERE id = $id', { id })
}

/** Newest first. */
export function listSites(core: Core): Site[] {
  return all<SiteRow>(core.db, 'SELECT * FROM sites ORDER BY created_at DESC, id DESC').map((r) => toSite(core, r))
}

export function getSite(core: Core, id: number): Site {
  return toSite(core, siteRow(core, id))
}

/** "" stays "" (number not informed). Anything else must be a valid number; the helper's message explains what is wrong. */
export function normalizeSitePhone(input: string, countryCode: string): string {
  const s = input.trim()
  if (s === '') return ''
  const r = normalizeWhatsApp(s, countryCode)
  if (!r.ok) fail(r.error)
  return r.e164
}

/** A single folder name (no path separators, no "..", no leading "." or "_"), or "". */
function cleanFolderName(raw: string): string {
  const s = raw.trim()
  if (!s) return ''
  if (/[\\/:*?"<>|]/.test(s) || s === '.' || s === '..' || s.startsWith('.') || s.startsWith('_') || s.toLowerCase() === 'node_modules') {
    fail('Nome de pasta inválido. Use só o nome da pasta dentro de projetos, por exemplo padaria-estrela.')
  }
  return s
}

function checkedValues(input: SiteInput, countryCode: string) {
  const name = cleanName(input.name)
  if (!name) fail('Informe o nome do site.')
  if (input.priceCents !== null && !isValidCents(input.priceCents)) fail('Informe um valor maior que zero ou deixe o preço vazio.')
  if (input.deliveryDate !== null && !isISODate(input.deliveryDate)) fail('Data de entrega inválida.')
  return {
    name,
    sourceType: input.sourceType,
    source: normalizeSource(input.sourceType, input.source),
    projectFolder: cleanFolderName(input.projectFolder ?? ''),
    clientName: cleanName(input.clientName),
    whatsapp: normalizeSitePhone(input.whatsapp, countryCode),
    priceCents: input.priceCents,
    deliveryDate: input.deliveryDate,
    notes: cleanNotes(input.notes),
    progress: input.progress,
  }
}

export interface SaveResult {
  site: Site
  /** True when a preview capture should start in the background. */
  capture: boolean
  /** True when the address (or its type) changed. */
  addressChanged: boolean
}

export function createSite(core: Core, input: SiteInput, countryCode: string): SaveResult {
  const v = checkedValues(input, countryCode)
  const now = core.now().toISOString()
  const { lastId } = run(
    core.db,
    `INSERT INTO sites (name, source_type, source, project_folder, client_name, whatsapp, price_cents, delivery_date, notes, progress,
       completed_at, preview_state, created_at, updated_at)
     VALUES ($name, $sourceType, $source, $projectFolder, $clientName, $whatsapp, $priceCents, $deliveryDate, $notes, $progress,
       $completedAt, $previewState, $now, $now)`,
    { ...v, completedAt: v.progress === 'concluido' ? now : null, previewState: v.source ? 'capturing' : 'none', now },
  )
  return { site: getSite(core, lastId), capture: v.source !== '', addressChanged: true }
}

/** Re-captures when the address changed and the preview is not an upload. Removing the address removes a captured preview. */
export function updateSite(core: Core, id: number, input: SiteInput, countryCode: string): SaveResult {
  const old = siteRow(core, id)
  const v = checkedValues(input, countryCode)
  const now = core.now().toISOString()
  const addressChanged = v.source !== old.source || v.sourceType !== old.source_type
  const isUpload = old.preview_kind === 'upload' && old.preview_file !== null
  let capture = false
  let preview = { state: old.preview_state, file: old.preview_file, kind: old.preview_kind, error: old.preview_error }
  if (addressChanged && !isUpload) {
    if (v.source) {
      capture = true
      preview = { ...preview, state: 'capturing', error: null }
    } else {
      preview = { state: 'none', file: null, kind: null, error: null }
    }
  }
  const completedAt = v.progress === 'concluido' ? (old.progress === 'concluido' ? old.completed_at : now) : null
  run(
    core.db,
    `UPDATE sites SET name = $name, source_type = $sourceType, source = $source, project_folder = $projectFolder, client_name = $clientName, whatsapp = $whatsapp,
       price_cents = $priceCents, delivery_date = $deliveryDate, notes = $notes, progress = $progress, completed_at = $completedAt,
       preview_state = $state, preview_file = $file, preview_kind = $kind, preview_error = $error, updated_at = $now
     WHERE id = $id`,
    { ...v, completedAt, state: preview.state, file: preview.file, kind: preview.kind, error: preview.error, now, id },
  )
  if (old.preview_file && preview.file === null) deleteMedia(core.paths.mediaDir, old.preview_file)
  return { site: getSite(core, id), capture, addressChanged }
}

/** Entries linked to the site keep existing without site (ON DELETE SET NULL); its status history goes with it. */
export function removeSite(core: Core, id: number): void {
  const row = siteRow(core, id)
  run(core.db, 'DELETE FROM sites WHERE id = $id', { id })
  deleteMedia(core.paths.mediaDir, row.preview_file)
}

export function setProgress(core: Core, id: number, progress: SiteProgress): Site {
  const old = siteRow(core, id)
  if (old.progress === progress) return toSite(core, old)
  const now = core.now().toISOString()
  run(core.db, 'UPDATE sites SET progress = $progress, completed_at = $completedAt, updated_at = $now WHERE id = $id', {
    id,
    progress,
    completedAt: progress === 'concluido' ? now : null,
    now,
  })
  return getSite(core, id)
}

/**
 * Sets, changes or clears (null) the contact status. Every call is saved in the history with its date,
 * except clearing a site that has no status, which changes nothing.
 */
export function setContactStatus(core: Core, id: number, status: ContactStatus | null): Site {
  const old = siteRow(core, id)
  if (status === null && old.contact_status === null) return toSite(core, old)
  const now = core.now().toISOString()
  tx(core.db, () => {
    run(core.db, 'UPDATE sites SET contact_status = $status, contact_status_at = $now, updated_at = $now WHERE id = $id', { id, status, now })
    run(core.db, 'INSERT INTO status_events (site_id, status, at) VALUES ($id, $status, $now)', { id, status, now })
  })
  return getSite(core, id)
}

/** Newest first. */
export function statusHistory(core: Core, id: number): StatusEvent[] {
  siteRow(core, id)
  return all<{ id: number; site_id: number; status: ContactStatus | null; at: string }>(
    core.db,
    'SELECT * FROM status_events WHERE site_id = $id ORDER BY at DESC, id DESC',
    { id },
  ).map((r) => ({ id: r.id, siteId: r.site_id, status: r.status, at: r.at }))
}

// ---------------------------------------------------------------- preview state

export function markCapturing(core: Core, id: number): void {
  run(core.db, "UPDATE sites SET preview_state = 'capturing', preview_error = NULL, updated_at = $now WHERE id = $id", { id, now: core.now().toISOString() })
}

/** Stores a finished capture or upload and returns the file it replaced (to delete), if any. */
export function setPreviewFile(core: Core, id: number, file: string, kind: 'captura' | 'upload'): string | null {
  const old = siteRow(core, id)
  const now = core.now().toISOString()
  run(
    core.db,
    `UPDATE sites SET preview_state = 'ok', preview_file = $file, preview_kind = $kind, preview_error = NULL, preview_at = $now, updated_at = $now
     WHERE id = $id`,
    { id, file, kind, now },
  )
  return old.preview_file && old.preview_file !== file ? old.preview_file : null
}

/** A failed capture keeps the previous file (an earlier upload is not lost): the site shows it with the failure. */
export function setPreviewFailed(core: Core, id: number, error: string): void {
  run(core.db, "UPDATE sites SET preview_state = 'failed', preview_error = $error, updated_at = $now WHERE id = $id", { id, error, now: core.now().toISOString() })
}

export function removePreview(core: Core, id: number): Site {
  const old = siteRow(core, id)
  run(
    core.db,
    "UPDATE sites SET preview_state = 'none', preview_file = NULL, preview_kind = NULL, preview_error = NULL, preview_at = NULL, updated_at = $now WHERE id = $id",
    { id, now: core.now().toISOString() },
  )
  deleteMedia(core.paths.mediaDir, old.preview_file)
  return getSite(core, id)
}

/** A capture was called off: show the previous image again if there is one, otherwise no preview. */
export function settleCancelledCapture(core: Core, id: number): void {
  run(
    core.db,
    `UPDATE sites SET preview_state = CASE WHEN preview_file IS NOT NULL THEN 'ok' ELSE 'none' END, preview_error = NULL
     WHERE id = $id AND preview_state = 'capturing'`,
    { id },
  )
}

/** Captures cannot survive a restart: mark the ones left in 'capturing' as failed. */
export function failInterruptedCaptures(core: Core): number {
  return run(core.db, "UPDATE sites SET preview_state = 'failed', preview_error = $error WHERE preview_state = 'capturing'", { error: INTERRUPTED_CAPTURE }).changes
}
