import { dialog } from 'electron'
import { join } from 'node:path'
import { UserError } from '../core/errors'
import type { DataPaths } from '../core/paths'
import { replaceUnreadableData, unusedPath } from './backup'
import { stamp } from './restoreFlow'

/**
 * The database cannot be opened at startup (a damaged file), so Configurações is out of reach.
 * Offers to restore a backup or to start with empty data; either way the current files are moved, unchanged,
 * into the safety copies folder. Returns true to try opening the data again, false to quit.
 */
export async function offerRecovery(paths: DataPaths, now: Date): Promise<boolean> {
  const keptDir = unusedPath(join(paths.safetyDir, `dados-danificados-${stamp(now)}`))
  const { response } = await dialog.showMessageBox({
    type: 'error',
    title: 'Painel Pessoal',
    message: 'Não foi possível abrir os dados. O arquivo pode estar danificado.',
    detail:
      `Arquivo: ${paths.dbPath}\n\nVocê pode restaurar um backup ou começar com dados vazios. ` +
      `Nos dois casos, os arquivos atuais não são apagados: ficam guardados, como estão, em:\n${keptDir}`,
    buttons: ['Restaurar um backup…', 'Começar com dados vazios', 'Sair'],
    defaultId: 0,
    cancelId: 2,
    noLink: true,
  })
  if (response !== 0 && response !== 1) return false

  let backup: string | null = null
  if (response === 0) {
    const r = await dialog.showOpenDialog({
      title: 'Restaurar backup',
      filters: [{ name: 'Backup do Painel (.zip)', extensions: ['zip'] }],
      properties: ['openFile'],
    })
    // Cancelled: ask again.
    if (r.canceled || !r.filePaths[0]) return true
    backup = r.filePaths[0]
  }
  try {
    replaceUnreadableData(paths, keptDir, backup)
  } catch (err) {
    console.error('[startup] recovery failed:', err)
    await dialog.showMessageBox({
      type: 'error',
      title: 'Painel Pessoal',
      message: err instanceof UserError ? err.message : 'Não foi possível substituir os dados.',
      buttons: ['OK'],
      noLink: true,
    })
  }
  return true
}
