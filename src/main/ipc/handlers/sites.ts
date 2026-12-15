import { shell } from 'electron'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, relative } from 'node:path'
import { z } from 'zod'
import { normalizeWhatsApp, waLink } from '@shared/phone'
import { fail } from '../../core/errors'
import { all } from '../../db/sql'
import { defaultCountryCode } from '../../settings/settings'
import { isHtmlPath, isHttpUrl } from '../../sites/source'
import {
  createSite, getSite, listSites, removePreview, removeSite, setContactStatus, setProgress, siteRow, statusHistory, updateSite,
} from '../../sites/sites'
import type { MainContext } from '../context'
import { IMAGE_FILTERS, showOpenFile } from '../dialogs'
import { contactStatus, id, siteInput, siteProgress, whatsappMessage } from '../schemas'
import type { GroupHandlers } from '../types'

const SITES = ['sites'] as const

const PROJECTS_DIR = join(homedir(), 'sites', 'projetos')

/**
 * Folder of the site inside PROJECTS_DIR (the first folder of its .html file), or null when the site is a URL,
 * lives elsewhere or the folder does not exist. Never returns PROJECTS_DIR itself.
 */
function projectFolder(row: { source_type: string; source: string; project_folder: string }): string | null {
  if (row.project_folder) {
    const explicit = join(PROJECTS_DIR, row.project_folder)
    return existsSync(explicit) ? explicit : null
  }
  if (row.source_type !== 'file') return null
  const rel = relative(PROJECTS_DIR, row.source)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null
  const top = rel.split(/[\\/]/)[0]
  if (!top || top === rel || top.startsWith('.') || top.startsWith('_') || top === 'node_modules') return null
  const folder = join(PROJECTS_DIR, top)
  return existsSync(folder) ? folder : null
}

/**
 * Captures run in the background: create and update return at once with previewState 'capturing',
 * and the capture sends CHANGED_EVENT 'sites' when it ends ('ok' or 'failed').
 */
export function siteHandlers(ctx: MainContext): GroupHandlers<'sites'> {
  return {
    list: { args: z.tuple([]), run: () => listSites(ctx.core()) },
    create: {
      args: z.tuple([siteInput]),
      changes: SITES,
      run: (input) => {
        const core = ctx.core()
        const r = createSite(core, input, defaultCountryCode(core))
        if (r.capture) ctx.previews.startInBackground(r.site.id)
        return r.site
      },
    },
    update: {
      args: z.tuple([id, siteInput]),
      changes: SITES,
      run: (siteId, input) => {
        const core = ctx.core()
        const r = updateSite(core, siteId, input, defaultCountryCode(core))
        if (r.capture) ctx.previews.startInBackground(siteId)
        else if (r.addressChanged) ctx.previews.cancel(siteId)
        return getSite(core, siteId)
      },
    },
    remove: {
      args: z.tuple([id]),
      changes: ['sites', 'finance'],
      run: async (siteId) => {
        const core = ctx.core()
        const folder = projectFolder(siteRow(core, siteId))
        // Another site uses the same project folder (a copy of the card, another page of the same project):
        // keep the folder, or that site would lose its files.
        const shared = folder !== null && all<{ source_type: string; source: string; project_folder: string }>(
          core.db, 'SELECT source_type, source, project_folder FROM sites WHERE id <> $id', { id: siteId },
        ).some((other) => projectFolder(other)?.toLowerCase() === folder.toLowerCase())
        if (folder && !shared) {
          try { await shell.trashItem(folder) } catch { fail('Não consegui enviar a pasta do site para a Lixeira. O site não foi excluído.') }
        }
        ctx.previews.cancel(siteId)
        removeSite(core, siteId)
      },
    },
    setProgress: { args: z.tuple([id, siteProgress]), changes: SITES, run: (siteId, progress) => setProgress(ctx.core(), siteId, progress) },
    setContactStatus: { args: z.tuple([id, contactStatus]), changes: SITES, run: (siteId, status) => setContactStatus(ctx.core(), siteId, status) },
    history: { args: z.tuple([id]), run: (siteId) => statusHistory(ctx.core(), siteId) },

    capturePreview: { args: z.tuple([id]), run: (siteId) => ctx.previews.capture(siteId) },
    uploadPreview: {
      args: z.tuple([id]),
      changes: (site) => (site ? SITES : []),
      run: async (siteId) => {
        siteRow(ctx.core(), siteId)
        const file = await showOpenFile(ctx, { title: 'Escolher imagem da prévia', filters: IMAGE_FILTERS })
        return file ? ctx.previews.upload(siteId, file) : null
      },
    },
    removePreview: {
      args: z.tuple([id]),
      changes: SITES,
      run: (siteId) => {
        ctx.previews.cancel(siteId)
        return removePreview(ctx.core(), siteId)
      },
    },
    pickHtmlFile: {
      args: z.tuple([]),
      run: () => showOpenFile(ctx, { title: 'Escolher arquivo HTML', filters: [{ name: 'Página HTML', extensions: ['html', 'htm'] }] }),
    },

    open: {
      args: z.tuple([id]),
      run: async (siteId) => {
        const site = siteRow(ctx.core(), siteId)
        if (!site.source) fail('Este site ainda não tem endereço.')
        if (site.source_type === 'url') {
          if (!isHttpUrl(site.source)) fail('Endereço inválido.')
          await shell.openExternal(site.source)
          return
        }
        if (!isHtmlPath(site.source) || !existsSync(site.source)) fail('Arquivo HTML não encontrado. Ele pode ter sido movido ou apagado.')
        const error = await shell.openPath(site.source)
        if (error) fail('Não foi possível abrir o arquivo no navegador.')
      },
    },
    openWhatsApp: {
      args: z.tuple([id, whatsappMessage]),
      run: async (siteId, message) => {
        const site = siteRow(ctx.core(), siteId)
        if (!site.whatsapp) fail('Este site não tem número de WhatsApp.')
        const phone = normalizeWhatsApp(site.whatsapp)
        if (!phone.ok) fail(phone.error)
        await shell.openExternal(waLink(phone.e164, message))
      },
    },
  }
}
