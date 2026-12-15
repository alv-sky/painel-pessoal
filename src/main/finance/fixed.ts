import type { DatabaseSync } from 'node:sqlite'
import type { FixedAmount, FixedExpense, FixedExpenseInput, FixedExpenseUpdate, FixedFilter, FixedOccurrence, YearMonth } from '@shared/contract'
import { addDays, addMonths, currentMonth, dueDateFor, isYearMonth, monthsBetween, todayISO } from '@shared/dates'
import { isValidCents } from '@shared/money'
import { assertCategoryKind } from '../categories/categories'
import type { Core } from '../core/core'
import { fail } from '../core/errors'
import { cleanName, cleanNotes, compareText, likeContains } from '../core/text'
import { all, one, run, tx, type Params } from '../db/sql'
import { effectiveAmount, isActiveIn } from './fixedRules'

interface Row {
  id: number
  name: string
  due_day: number
  category_id: number | null
  category_name: string | null
  start_month: string
  end_month: string | null
  notes: string
  created_at: string
}
interface AmountRow { fixed_id: number; from_month: string; amount_cents: number }

const SELECT = 'SELECT f.*, c.name AS category_name FROM fixed_expenses f LEFT JOIN categories c ON c.id = f.category_id'

function amountsByFixed(db: DatabaseSync, id?: number): Map<number, FixedAmount[]> {
  const rows = id === undefined
    ? all<AmountRow>(db, 'SELECT * FROM fixed_amounts ORDER BY fixed_id, from_month')
    : all<AmountRow>(db, 'SELECT * FROM fixed_amounts WHERE fixed_id = $id ORDER BY from_month', { id })
  const map = new Map<number, FixedAmount[]>()
  for (const r of rows) {
    const list = map.get(r.fixed_id) ?? []
    list.push({ fromMonth: r.from_month, amountCents: r.amount_cents })
    map.set(r.fixed_id, list)
  }
  return map
}

function toFixed(r: Row, amounts: FixedAmount[], month: YearMonth): FixedExpense {
  if (amounts.length === 0) throw new Error(`fixed expense ${r.id} has no amount`)
  return {
    id: r.id,
    name: r.name,
    dueDay: r.due_day,
    categoryId: r.category_id,
    categoryName: r.category_name,
    startMonth: r.start_month,
    endMonth: r.end_month,
    notes: r.notes,
    amounts,
    // Ended: the last amount actually charged, not a change planned for after the end.
    currentAmountCents: effectiveAmount(amounts, r.end_month !== null && month > r.end_month ? r.end_month : month),
    createdAt: r.created_at,
  }
}

/** SQL condition and parameters for a FixedFilter (text: name, notes and category, accent and case insensitive). */
function filterSql(filter: FixedFilter): { where: string; params: Params } {
  const where: string[] = []
  const params: Params = {}
  if (filter.categoryId != null) { where.push('f.category_id = $categoryId'); params.categoryId = filter.categoryId }
  const text = filter.text?.trim()
  if (text) {
    where.push(`(fold(f.name) LIKE $text ESCAPE '\\' OR fold(f.notes) LIKE $text ESCAPE '\\' OR fold(c.name) LIKE $text ESCAPE '\\')`)
    params.text = likeContains(text)
  }
  return { where: where.length ? ` WHERE ${where.join(' AND ')}` : '', params }
}

/** Ordered by due day, then name. Only those that match `filter`, when given. */
export function listFixed(core: Core, filter: FixedFilter = {}): FixedExpense[] {
  const month = currentMonth(core.now())
  const amounts = amountsByFixed(core.db)
  const { where, params } = filterSql(filter)
  return all<Row>(core.db, SELECT + where, params)
    .map((r) => toFixed(r, amounts.get(r.id) ?? [], month))
    .sort((a, b) => a.dueDay - b.dueDay || compareText(a.name, b.name))
}

export function getFixed(core: Core, id: number): FixedExpense {
  const row = one<Row>(core.db, `${SELECT} WHERE f.id = $id`, { id })
  if (!row) fail('Despesa fixa não encontrada.')
  return toFixed(row, amountsByFixed(core.db, id).get(id) ?? [], currentMonth(core.now()))
}

function checkedFields(db: DatabaseSync, input: FixedExpenseUpdate) {
  const name = cleanName(input.name)
  if (!name) fail('Informe o nome da despesa fixa.')
  if (!Number.isInteger(input.dueDay) || input.dueDay < 1 || input.dueDay > 31) fail('O dia de vencimento deve ser de 1 a 31.')
  if (!isYearMonth(input.startMonth)) fail('Mês de início inválido.')
  if (input.endMonth !== null && !isYearMonth(input.endMonth)) fail('Mês final inválido.')
  if (input.endMonth !== null && input.endMonth < input.startMonth) fail('O mês final não pode ser antes do mês de início.')
  assertCategoryKind(db, input.categoryId, 'fixa')
  return { name, dueDay: input.dueDay, categoryId: input.categoryId, startMonth: input.startMonth, endMonth: input.endMonth, notes: cleanNotes(input.notes) }
}

/** The first amount starts at startMonth. */
export function createFixed(core: Core, input: FixedExpenseInput): FixedExpense {
  if (!isValidCents(input.amountCents)) fail('Informe um valor maior que zero.')
  const fields = checkedFields(core.db, input)
  const id = tx(core.db, () => {
    const { lastId } = run(
      core.db,
      `INSERT INTO fixed_expenses (name, due_day, category_id, start_month, end_month, notes, created_at)
       VALUES ($name, $dueDay, $categoryId, $startMonth, $endMonth, $notes, $createdAt)`,
      { ...fields, createdAt: core.now().toISOString() },
    )
    run(core.db, 'INSERT INTO fixed_amounts (fixed_id, from_month, amount_cents) VALUES ($id, $month, $amount)', { id: lastId, month: input.startMonth, amount: input.amountCents })
    return lastId
  })
  return getFixed(core, id)
}

/** Changes everything but the amount. Amount history and paid months are kept. */
export function updateFixed(core: Core, id: number, update: FixedExpenseUpdate): FixedExpense {
  getFixed(core, id)
  const fields = checkedFields(core.db, update)
  run(
    core.db,
    `UPDATE fixed_expenses SET name = $name, due_day = $dueDay, category_id = $categoryId,
       start_month = $startMonth, end_month = $endMonth, notes = $notes WHERE id = $id`,
    { ...fields, id },
  )
  return getFixed(core, id)
}

/** The amount from `fromMonth` on. Earlier months keep their amount; a change already at that month is replaced. */
export function setFixedAmount(core: Core, id: number, fromMonth: YearMonth, amountCents: number): FixedExpense {
  const fx = getFixed(core, id)
  if (!isYearMonth(fromMonth)) fail('Mês inválido.')
  if (!isValidCents(amountCents)) fail('Informe um valor maior que zero.')
  if (fromMonth < fx.startMonth) fail('O novo valor não pode começar antes do mês de início da despesa.')
  if (fx.endMonth !== null && fromMonth > fx.endMonth) fail('O novo valor não pode começar depois do mês final da despesa.')
  run(
    core.db,
    `INSERT INTO fixed_amounts (fixed_id, from_month, amount_cents) VALUES ($id, $month, $amount)
     ON CONFLICT (fixed_id, from_month) DO UPDATE SET amount_cents = excluded.amount_cents`,
    { id, month: fromMonth, amount: amountCents },
  )
  return getFixed(core, id)
}

export function deleteFixed(core: Core, id: number): void {
  getFixed(core, id)
  run(core.db, 'DELETE FROM fixed_expenses WHERE id = $id', { id })
}

function paidMap(db: DatabaseSync, month: YearMonth): Map<number, string> {
  const rows = all<{ fixed_id: number; paid_at: string }>(db, 'SELECT fixed_id, paid_at FROM fixed_payments WHERE month = $month', { month })
  return new Map(rows.map((r) => [r.fixed_id, r.paid_at]))
}

function occurrence(fx: FixedExpense, month: YearMonth, paidAt: string | null): FixedOccurrence {
  return {
    fixedId: fx.id,
    name: fx.name,
    month,
    dueDate: dueDateFor(month, fx.dueDay),
    amountCents: effectiveAmount(fx.amounts, month),
    paid: paidAt !== null,
    paidAt,
    categoryId: fx.categoryId,
    categoryName: fx.categoryName,
  }
}

/** Every fixed expense active in the month (and matching `filter`), ordered by due date. */
export function fixedOccurrences(core: Core, month: YearMonth, filter: FixedFilter = {}): FixedOccurrence[] {
  const paid = paidMap(core.db, month)
  return listFixed(core, filter)
    .filter((fx) => isActiveIn(fx, month))
    .map((fx) => occurrence(fx, month, paid.get(fx.id) ?? null))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || compareText(a.name, b.name))
}

export function setFixedPaid(core: Core, fixedId: number, month: YearMonth, paid: boolean): FixedOccurrence {
  const fx = getFixed(core, fixedId)
  if (!isYearMonth(month)) fail('Mês inválido.')
  if (!isActiveIn(fx, month)) fail('Esta despesa fixa não conta neste mês.')
  if (paid) {
    run(core.db, 'INSERT OR IGNORE INTO fixed_payments (fixed_id, month, paid_at) VALUES ($id, $month, $at)', { id: fixedId, month, at: core.now().toISOString() })
  } else {
    run(core.db, 'DELETE FROM fixed_payments WHERE fixed_id = $id AND month = $month', { id: fixedId, month })
  }
  const row = one<{ paid_at: string }>(core.db, 'SELECT paid_at FROM fixed_payments WHERE fixed_id = $id AND month = $month', { id: fixedId, month })
  return occurrence(fx, month, row?.paid_at ?? null)
}

/** Months before the current one still checked for unpaid occurrences. */
const OVERDUE_MONTHS_BACK = 3

/**
 * Unpaid occurrences that are overdue or due within `days` days from today, by due date.
 * An unpaid month stays listed until it is marked paid, for up to three months back, so a bill
 * nobody marks as paid does not pile up for ever.
 */
export function upcomingFixed(core: Core, days: number): FixedOccurrence[] {
  const now = core.now()
  const today = todayISO(now)
  const limit = addDays(today, days)
  const thisMonth = currentMonth(now)
  return monthsBetween(addMonths(thisMonth, -OVERDUE_MONTHS_BACK), addMonths(thisMonth, 1))
    .flatMap((m) => fixedOccurrences(core, m))
    .filter((o) => !o.paid && o.dueDate <= limit)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || compareText(a.name, b.name))
}
