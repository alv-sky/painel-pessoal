import { z } from 'zod'
import { createSaving, deleteSaving, depositSaving, listSavings, updateSaving, withdrawSaving } from '../../savings/savings'
import type { MainContext } from '../context'
import { id, isoDate, savingInput, savingMove, savingUpdate } from '../schemas'
import type { GroupHandlers } from '../types'

/** Guardar e retirar também criam lançamentos (e às vezes categorias), por isso avisam 'finance' e 'categories'. */
export function savingsHandlers(ctx: MainContext): GroupHandlers<'savings'> {
  return {
    list: { args: z.tuple([]), run: () => listSavings(ctx.core().db) },
    create: { args: z.tuple([savingInput, isoDate.nullable()]), changes: ['finance', 'categories'], run: (input, date) => createSaving(ctx.core(), input, date) },
    update: { args: z.tuple([id, savingUpdate]), changes: ['finance'], run: (savingId, input) => updateSaving(ctx.core(), savingId, input) },
    remove: { args: z.tuple([id]), changes: ['finance'], run: (savingId) => deleteSaving(ctx.core().db, savingId) },
    deposit: { args: z.tuple([id, savingMove]), changes: ['finance', 'categories'], run: (savingId, move) => depositSaving(ctx.core(), savingId, move) },
    withdraw: { args: z.tuple([id, savingMove]), changes: ['finance', 'categories'], run: (savingId, move) => withdrawSaving(ctx.core(), savingId, move) },
  }
}
