import { writeFileSync } from 'node:fs'
import { z } from 'zod'
import { buildCsv, defaultCsvName } from '../../finance/csv'
import { createEntry, deleteEntry, deleteInstallments, listEntries, updateEntry } from '../../finance/entries'
import { createFixed, deleteFixed, fixedOccurrences, listFixed, setFixedAmount, setFixedPaid, updateFixed, upcomingFixed } from '../../finance/fixed'
import { summary } from '../../finance/summary'
import type { MainContext } from '../context'
import { showSaveDialog, writeChosenFile } from '../dialogs'
import { cents, csvRequest, entryFilter, entryInput, fixedFilter, fixedInput, fixedUpdate, id, summaryRange, upcomingDays, yearMonth } from '../schemas'
import type { GroupHandlers } from '../types'

const FINANCE = ['finance'] as const

export function financeHandlers(ctx: MainContext): GroupHandlers<'finance'> {
  return {
    listEntries: { args: z.tuple([entryFilter]), run: (filter) => listEntries(ctx.core().db, filter) },
    createEntry: { args: z.tuple([entryInput]), changes: FINANCE, run: (input) => createEntry(ctx.core(), input) },
    updateEntry: { args: z.tuple([id, entryInput]), changes: FINANCE, run: (entryId, input) => updateEntry(ctx.core(), entryId, input) },
    deleteEntry: { args: z.tuple([id]), changes: FINANCE, run: (entryId) => deleteEntry(ctx.core().db, entryId) },
    deleteInstallments: { args: z.tuple([id]), changes: FINANCE, run: (entryId) => deleteInstallments(ctx.core().db, entryId) },

    listFixed: { args: z.tuple([fixedFilter.optional()]), run: (filter) => listFixed(ctx.core(), filter) },
    createFixed: { args: z.tuple([fixedInput]), changes: FINANCE, run: (input) => createFixed(ctx.core(), input) },
    updateFixed: { args: z.tuple([id, fixedUpdate]), changes: FINANCE, run: (fixedId, update) => updateFixed(ctx.core(), fixedId, update) },
    setFixedAmount: {
      args: z.tuple([id, yearMonth, cents]),
      changes: FINANCE,
      run: (fixedId, fromMonth, amount) => setFixedAmount(ctx.core(), fixedId, fromMonth, amount),
    },
    deleteFixed: { args: z.tuple([id]), changes: FINANCE, run: (fixedId) => deleteFixed(ctx.core(), fixedId) },
    fixedOccurrences: { args: z.tuple([yearMonth, fixedFilter.optional()]), run: (month, filter) => fixedOccurrences(ctx.core(), month, filter) },
    setFixedPaid: {
      args: z.tuple([id, yearMonth, z.boolean()]),
      changes: FINANCE,
      run: (fixedId, month, paid) => setFixedPaid(ctx.core(), fixedId, month, paid),
    },
    upcomingFixed: { args: z.tuple([upcomingDays]), run: (days) => upcomingFixed(ctx.core(), days) },

    summary: { args: summaryRange, run: (from, to) => summary(ctx.core(), from, to) },
    exportCsv: {
      args: z.tuple([csvRequest]),
      run: async (request) => {
        const core = ctx.core()
        const path = await showSaveDialog(ctx, {
          title: 'Exportar CSV',
          fileName: defaultCsvName(request, core.now()),
          filters: [{ name: 'Planilha CSV', extensions: ['csv'] }],
        })
        if (!path) return null
        const csv = buildCsv(core, request)
        writeChosenFile(() => writeFileSync(path, csv, 'utf8'))
        return path
      },
    },
  }
}
