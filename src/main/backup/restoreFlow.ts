import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { resolveTone } from '@shared/contract'
import { formatDateTimeBR } from '@shared/dates'
import { fail, UserError } from '../core/errors'
import type { MainContext } from '../ipc/context'
import { showMessage, showOpenFile } from '../ipc/dialogs'
import { getSettings } from '../settings/settings'
import { failInterruptedCaptures } from '../sites/sites'
import { databaseLooksDamaged, stageBackup, type StagedBackup } from './backup'

/** Local date and time for file and folder names, for example "2026-12-01_09-30-00". */
export function stamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
}

/**
 * Choose file, validate it completely (nothing is touched yet), confirm in a native dialog,
 * save a safety copy of the current data, swap, migrate, reload the window.
 * Returns false when the user cancels. Throws a pt-BR error when the file is not a valid backup.
 */
export async function restoreBackupFlow(ctx: MainContext): Promise<boolean> {
  const file = await showOpenFile(ctx, { title: 'Restaurar backup', filters: [{ name: 'Backup do Painel (.zip)', extensions: ['zip'] }] })
  if (!file) return false

  const { paths } = ctx.store
  const when = stamp(ctx.core().now())
  const staging = join(paths.dataDir, `.restauracao-${when}`)
  try {
    let staged: StagedBackup
    try {
      staged = stageBackup(file, staging)
    } catch (err) {
      if (err instanceof UserError) throw err
      console.error('[backup] invalid backup:', err)
      fail('Este arquivo não é um backup válido do Painel Pessoal.')
    }

    const madeAt = staged.manifest.createdAt ? formatDateTimeBR(staged.manifest.createdAt, true) : ''
    const damaged = databaseLooksDamaged(ctx.core().db)
    const answer = await showMessage(ctx, {
      type: 'warning',
      title: 'Restaurar backup',
      message: 'Substituir os dados atuais por este backup?',
      detail:
        `${madeAt ? `Backup feito em ${madeAt}.\n\n` : ''}` +
        `${damaged ? 'Os dados atuais parecem danificados. Eles não serão apagados: os arquivos atuais ficam guardados como estão.\n\n' : ''}` +
        'Todos os lançamentos, sites, imagens e configurações atuais serão substituídos. ' +
        `Antes disso, uma cópia de segurança dos dados atuais será salva em:\n${paths.safetyDir}`,
      buttons: ['Restaurar', 'Cancelar'],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    })
    if (answer !== 0) return false

    ctx.previews.reset()
    try {
      ctx.store.restore(staged, join(paths.safetyDir, `antes-de-restaurar-${when}.zip`), ctx.appVersion)
    } finally {
      // Captures dropped by reset() must not stay "capturando", whether the restore worked or the old data came back.
      failInterruptedCaptures(ctx.core())
    }
    ctx.setTone(resolveTone(getSettings(ctx.core()).background))
    const win = ctx.window()
    // Let this call answer first, then reload so every view reads the restored data.
    setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.reload() }, 300)
    return true
  } finally {
    try { rmSync(staging, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }) } catch (err) { console.warn('[restore] could not remove', staging, err) }
  }
}
