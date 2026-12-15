import type { DatabaseSync } from 'node:sqlite'
import {
  SAVING_DEPOSIT_CATEGORY, SAVING_WITHDRAW_CATEGORY,
  type EntryKind, type ISODate, type Saving, type SavingInput, type SavingMove,
} from '@shared/contract'
import { isISODate } from '@shared/dates'
import { formatBRL, isValidCents, MAX_CENTS } from '@shared/money'
import type { Core } from '../core/core'
import { fail } from '../core/errors'
import { cleanName, cleanNotes, nameKey } from '../core/text'
import { all, one, run, tx } from '../db/sql'
import { createEntry } from '../finance/entries'

interface Row {
  id: number
  name: string
  amount_cents: number
  notes: string
  updated_at: string
}

const toSaving = (r: Row): Saving => ({ id: r.id, name: r.name, amountCents: r.amount_cents, notes: r.notes, updatedAt: r.updated_at })

/** Maior valor primeiro. */
export function listSavings(db: DatabaseSync): Saving[] {
  return all<Row>(db, 'SELECT * FROM savings ORDER BY amount_cents DESC, id DESC').map(toSaving)
}

function getSaving(db: DatabaseSync, id: number): Saving {
  const row = one<Row>(db, 'SELECT * FROM savings WHERE id = $id', { id })
  if (!row) fail('Economia não encontrada.')
  return toSaving(row)
}

/** allowZero: a correction may leave the saving empty (as a full withdrawal does). */
function checked(input: SavingInput, allowZero = false) {
  const name = cleanName(input.name)
  if (!name) fail('Informe o nome (ex.: Poupança, Reserva).')
  if (!(isValidCents(input.amountCents) || (allowZero && input.amountCents === 0))) fail('Informe um valor maior que zero.')
  return { name, amount: input.amountCents, notes: cleanNotes(input.notes) }
}

/** The category of the automatic entries. Created again if the user removed it; a renamed one is not found by name, so a new one is made. */
function autoCategory(db: DatabaseSync, kind: EntryKind, name: string): number {
  const row = one<{ id: number }>(db, 'SELECT id FROM categories WHERE kind = $kind AND name_key = $key', { kind, key: nameKey(name) })
  if (row) return row.id
  return Number(run(db, 'INSERT INTO categories (kind, name, name_key) VALUES ($kind, $name, $key)', { kind, name, key: nameKey(name) }).lastId)
}

function recordEntry(core: Core, kind: EntryKind, savingName: string, amountCents: number, date: ISODate): void {
  const deposit = kind === 'despesa'
  createEntry(core, {
    kind,
    description: deposit ? `Guardado em ${savingName}` : `Retirado de ${savingName}`,
    amountCents,
    date,
    categoryId: autoCategory(core.db, kind, deposit ? SAVING_DEPOSIT_CATEGORY : SAVING_WITHDRAW_CATEGORY),
    siteId: null,
    paymentMethod: null,
    notes: 'Lançado automaticamente pela tela Economias.',
  })
}

/** expenseDate: também lança o valor inicial como despesa nessa data. */
export function createSaving(core: Core, input: SavingInput, expenseDate: ISODate | null = null): Saving {
  const v = checked(input)
  if (expenseDate !== null && !isISODate(expenseDate)) fail('Data inválida.')
  return tx(core.db, () => {
    const now = core.now().toISOString()
    const { lastId } = run(core.db, 'INSERT INTO savings (name, amount_cents, notes, created_at, updated_at) VALUES ($name, $amount, $notes, $now, $now)', { ...v, now })
    if (expenseDate !== null) recordEntry(core, 'despesa', v.name, v.amount, expenseDate)
    return getSaving(core.db, Number(lastId))
  })
}

/** Correção direta: não lança nada em Finanças. */
export function updateSaving(core: Core, id: number, input: SavingInput): Saving {
  getSaving(core.db, id)
  const v = checked(input, true)
  run(core.db, 'UPDATE savings SET name = $name, amount_cents = $amount, notes = $notes, updated_at = $now WHERE id = $id', { ...v, id, now: core.now().toISOString() })
  return getSaving(core.db, id)
}

export function deleteSaving(db: DatabaseSync, id: number): void {
  getSaving(db, id)
  run(db, 'DELETE FROM savings WHERE id = $id', { id })
}

function move(core: Core, id: number, m: SavingMove, sign: 1 | -1): Saving {
  if (!isValidCents(m.amountCents)) fail('Informe um valor maior que zero.')
  if (!isISODate(m.date)) fail('Data inválida.')
  return tx(core.db, () => {
    const saving = getSaving(core.db, id)
    const next = saving.amountCents + sign * m.amountCents
    if (next < 0) fail(`Não dá para retirar mais do que está guardado (${formatBRL(saving.amountCents)}).`)
    if (next > MAX_CENTS) fail('Valor muito alto.')
    run(core.db, 'UPDATE savings SET amount_cents = $next, updated_at = $now WHERE id = $id', { id, next, now: core.now().toISOString() })
    recordEntry(core, sign === 1 ? 'despesa' : 'lucro', saving.name, m.amountCents, m.date)
    return getSaving(core.db, id)
  })
}

/** Guardar: soma ao valor e lança uma despesa (categoria Economias). */
export const depositSaving = (core: Core, id: number, m: SavingMove): Saving => move(core, id, m, 1)
/** Retirar: tira do valor e lança um lucro (categoria Retirada de economias). */
export const withdrawSaving = (core: Core, id: number, m: SavingMove): Saving => move(core, id, m, -1)
