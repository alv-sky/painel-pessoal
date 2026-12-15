import type { DatabaseSync } from 'node:sqlite'
import { MAX_INSTALLMENTS, type Entry, type EntryFilter, type EntryInput, type EntryKind, type PaymentMethod } from '@shared/contract'
import { isISODate } from '@shared/dates'
import { installmentDate, splitInstallments } from '@shared/installments'
import { isValidCents } from '@shared/money'
import { assertCategoryKind } from '../categories/categories'
import type { Core } from '../core/core'
import { fail } from '../core/errors'
import { cleanName, cleanNotes, likeContains } from '../core/text'
import { all, one, run, tx, type Params } from '../db/sql'

interface Row {
  id: number
  kind: EntryKind
  description: string
  amount_cents: number
  date: string
  category_id: number | null
  category_name: string | null
  site_id: number | null
  site_name: string | null
  payment_method: PaymentMethod | null
  installment_group: number | null
  installment_number: number | null
  installment_count: number | null
  notes: string
  created_at: string
}

const SELECT = `
  SELECT e.*, c.name AS category_name, s.name AS site_name
  FROM entries e
  LEFT JOIN categories c ON c.id = e.category_id
  LEFT JOIN sites s ON s.id = e.site_id`

const toEntry = (r: Row): Entry => ({
  id: r.id,
  kind: r.kind,
  description: r.description,
  amountCents: r.amount_cents,
  date: r.date,
  categoryId: r.category_id,
  categoryName: r.category_name,
  siteId: r.site_id,
  siteName: r.site_name,
  paymentMethod: r.payment_method ?? null,
  installment: r.installment_number != null && r.installment_count != null ? { number: r.installment_number, count: r.installment_count } : null,
  notes: r.notes,
  createdAt: r.created_at,
})

/** SQL condition matching a text in description, notes, category and site name (accent and case insensitive). */
export const ENTRY_TEXT_MATCH = `(fold(e.description) LIKE $text ESCAPE '\\' OR fold(e.notes) LIKE $text ESCAPE '\\'
  OR fold(c.name) LIKE $text ESCAPE '\\' OR fold(s.name) LIKE $text ESCAPE '\\')`

/** Newest date first. */
export function listEntries(db: DatabaseSync, filter: EntryFilter): Entry[] {
  const where: string[] = []
  const params: Params = {}
  if (filter.kind) { where.push('e.kind = $kind'); params.kind = filter.kind }
  if (filter.from) { where.push('e.date >= $from'); params.from = filter.from }
  if (filter.to) { where.push('e.date <= $to'); params.to = filter.to }
  if (filter.categoryId != null) { where.push('e.category_id = $categoryId'); params.categoryId = filter.categoryId }
  const text = filter.text?.trim()
  if (text) { where.push(ENTRY_TEXT_MATCH); params.text = likeContains(text) }
  const sql = `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY e.date DESC, e.id DESC`
  return all<Row>(db, sql, params).map(toEntry)
}

export function getEntry(db: DatabaseSync, id: number): Entry {
  const row = one<Row>(db, `${SELECT} WHERE e.id = $id`, { id })
  if (!row) fail('Lançamento não encontrado.')
  return toEntry(row)
}

function checkedValues(db: DatabaseSync, input: EntryInput): Params {
  const description = cleanName(input.description)
  if (!description) fail('Informe a descrição.')
  if (!isValidCents(input.amountCents)) fail('Informe um valor maior que zero.')
  if (!isISODate(input.date)) fail('Data inválida.')
  assertCategoryKind(db, input.categoryId, input.kind)
  if (input.siteId !== null && !one(db, 'SELECT id FROM sites WHERE id = $id', { id: input.siteId })) fail('O site escolhido não existe mais.')
  const paymentMethod = input.kind === 'despesa' ? input.paymentMethod ?? null : null
  if (paymentMethod !== null && paymentMethod !== 'pix' && paymentMethod !== 'cartao') fail('Forma de pagamento inválida.')
  return {
    paymentMethod,
    kind: input.kind,
    description,
    amount: input.amountCents,
    date: input.date,
    categoryId: input.categoryId,
    siteId: input.siteId,
    notes: cleanNotes(input.notes),
  }
}

const INSERT = `INSERT INTO entries (kind, description, amount_cents, date, category_id, site_id, payment_method, notes, created_at)
  VALUES ($kind, $description, $amount, $date, $categoryId, $siteId, $paymentMethod, $notes, $createdAt)`

/** Creates the entry. A despesa with `installments` >= 2 becomes that many monthly entries; returns the first. */
export function createEntry(core: Core, input: EntryInput): Entry {
  const values = checkedValues(core.db, input)
  const count = input.installments ?? 1
  if (!Number.isInteger(count) || count < 1 || count > MAX_INSTALLMENTS) fail(`Informe de 1 a ${MAX_INSTALLMENTS} parcelas.`)
  const createdAt = core.now().toISOString()
  if (count === 1 || input.kind !== 'despesa') {
    const { lastId } = run(core.db, INSERT, { ...values, createdAt })
    return getEntry(core.db, lastId)
  }
  if (input.amountCents < count) fail('O valor total é menor que o número de parcelas.')
  return tx(core.db, () => {
    const amounts = splitInstallments(input.amountCents, count)
    let group = 0
    amounts.forEach((amount, i) => {
      const { lastId } = run(core.db, INSERT, { ...values, amount, date: installmentDate(input.date, i), createdAt })
      if (i === 0) group = lastId
      run(core.db, 'UPDATE entries SET installment_group = $group, installment_number = $n, installment_count = $count WHERE id = $id', {
        group, n: i + 1, count, id: lastId,
      })
    })
    return getEntry(core.db, group)
  })
}

export function updateEntry(core: Core, id: number, input: EntryInput): Entry {
  getEntry(core.db, id)
  const values = checkedValues(core.db, input)
  run(
    core.db,
    `UPDATE entries SET kind = $kind, description = $description, amount_cents = $amount, date = $date,
       category_id = $categoryId, site_id = $siteId, payment_method = $paymentMethod, notes = $notes WHERE id = $id`,
    { ...values, id },
  )
  return getEntry(core.db, id)
}

export function deleteEntry(db: DatabaseSync, id: number): void {
  getEntry(db, id)
  run(db, 'DELETE FROM entries WHERE id = $id', { id })
}

/** Deletes every installment of the parcelamento `id` belongs to (just `id` when it is à vista). */
export function deleteInstallments(db: DatabaseSync, id: number): number {
  getEntry(db, id)
  const row = one<{ installment_group: number | null }>(db, 'SELECT installment_group FROM entries WHERE id = $id', { id })
  if (row?.installment_group == null) { run(db, 'DELETE FROM entries WHERE id = $id', { id }); return 1 }
  return run(db, 'DELETE FROM entries WHERE installment_group = $group', { group: row.installment_group }).changes
}
