import type { MonthSummary, YearMonth } from '@shared/contract'
import { lastDay, monthsBetween } from '@shared/dates'
import type { Core } from '../core/core'
import { all } from '../db/sql'
import { listFixed } from './fixed'
import { effectiveAmount, isActiveIn } from './fixedRules'

/**
 * One item per month from `from` to `to` (inclusive, oldest first), including empty months.
 * fixasCents counts every fixed expense active in the month, paid or not; saldo = lucros - despesas - fixas.
 */
export function summary(core: Core, from: YearMonth, to: YearMonth): MonthSummary[] {
  const months = monthsBetween(from, to)
  if (months.length === 0) return []

  const totals = all<{ month: string; kind: 'lucro' | 'despesa'; total: number }>(
    core.db,
    `SELECT substr(date, 1, 7) AS month, kind, SUM(amount_cents) AS total FROM entries
     WHERE date >= $from AND date <= $to GROUP BY month, kind`,
    { from: `${from}-01`, to: lastDay(to) },
  )
  const entryTotal = new Map(totals.map((t) => [`${t.month}|${t.kind}`, Number(t.total)]))

  const paid = new Set(
    all<{ fixed_id: number; month: string }>(core.db, 'SELECT fixed_id, month FROM fixed_payments WHERE month >= $from AND month <= $to', { from, to })
      .map((p) => `${p.fixed_id}|${p.month}`),
  )
  const fixed = listFixed(core)

  return months.map((month) => {
    let fixas = 0
    let pagas = 0
    for (const fx of fixed) {
      if (!isActiveIn(fx, month)) continue
      const amount = effectiveAmount(fx.amounts, month)
      fixas += amount
      if (paid.has(`${fx.id}|${month}`)) pagas += amount
    }
    const lucros = entryTotal.get(`${month}|lucro`) ?? 0
    const despesas = entryTotal.get(`${month}|despesa`) ?? 0
    return {
      month,
      lucrosCents: lucros,
      despesasCents: despesas,
      fixasCents: fixas,
      fixasPagasCents: pagas,
      fixasPendentesCents: fixas - pagas,
      saldoCents: lucros - despesas - fixas,
    }
  })
}
