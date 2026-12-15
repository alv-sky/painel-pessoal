import { app, dialog, type FileFilter, type MessageBoxOptions } from 'electron'
import { join } from 'node:path'
import { fail, UserError } from '../core/errors'
import type { MainContext } from './context'

export const IMAGE_FILTERS: FileFilter[] = [{ name: 'Imagens (JPG, PNG, WebP)', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]

/** Save dialog starting in Documentos. Returns the chosen path, or null when cancelled. */
export async function showSaveDialog(ctx: MainContext, o: { title: string; fileName: string; filters: FileFilter[] }): Promise<string | null> {
  const options = { title: o.title, defaultPath: join(app.getPath('documents'), o.fileName), filters: o.filters }
  const win = ctx.window()
  const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options)
  return r.canceled || !r.filePath ? null : r.filePath
}

/** Open dialog for one file. Returns its path, or null when cancelled. */
export async function showOpenFile(ctx: MainContext, o: { title: string; filters: FileFilter[] }): Promise<string | null> {
  const options = { title: o.title, filters: o.filters, properties: ['openFile' as const] }
  const win = ctx.window()
  const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
  return r.canceled || r.filePaths.length === 0 ? null : r.filePaths[0]!
}

/** Runs a write to a place the user chose; a disk or permission error becomes a pt-BR message. */
export function writeChosenFile(write: () => void): void {
  try {
    write()
  } catch (err) {
    if (err instanceof UserError) throw err
    console.error('[file] write failed:', err)
    fail('Não foi possível salvar o arquivo nesse local. Escolha outra pasta.')
  }
}

export async function showMessage(ctx: MainContext, options: MessageBoxOptions): Promise<number> {
  const win = ctx.window()
  const r = win ? await dialog.showMessageBox(win, options) : await dialog.showMessageBox(options)
  return r.response
}
