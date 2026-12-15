import { shell } from 'electron'
import { z } from 'zod'
import { todayISO } from '@shared/dates'
import { writeBackup } from '../../backup/backup'
import { restoreBackupFlow } from '../../backup/restoreFlow'
import { recentActivity } from '../../data/activity'
import { search } from '../../data/search'
import type { MainContext } from '../context'
import { showSaveDialog, writeChosenFile } from '../dialogs'
import { activityLimit, searchQuery } from '../schemas'
import type { GroupHandlers } from '../types'

export function dataHandlers(ctx: MainContext): GroupHandlers<'data'> {
  return {
    info: {
      args: z.tuple([]),
      run: () => {
        const p = ctx.core().paths
        return { appVersion: ctx.appVersion, dataDir: p.dataDir, dbPath: p.dbPath, mediaDir: p.mediaDir }
      },
    },
    openFolder: {
      args: z.tuple([]),
      run: async () => {
        await shell.openPath(ctx.core().paths.dataDir)
      },
    },
    exportBackup: {
      args: z.tuple([]),
      run: async () => {
        const core = ctx.core()
        const path = await showSaveDialog(ctx, {
          title: 'Salvar backup',
          fileName: `painel-backup-${todayISO(core.now())}.zip`,
          filters: [{ name: 'Backup do Painel (.zip)', extensions: ['zip'] }],
        })
        if (!path) return null
        writeChosenFile(() => writeBackup(ctx.core(), path, ctx.appVersion))
        return path
      },
    },
    restoreBackup: { args: z.tuple([]), changes: (restored) => (restored ? ['all'] : []), run: () => restoreBackupFlow(ctx) },
    recentActivity: { args: z.tuple([activityLimit]), run: (limit) => recentActivity(ctx.core(), limit) },
    search: { args: z.tuple([searchQuery]), run: (query) => search(ctx.core(), query) },
  }
}
