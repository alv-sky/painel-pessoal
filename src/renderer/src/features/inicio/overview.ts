import type { ChangeScope, MonthSummary, YearMonth } from '@shared/contract'
import { addMonths, currentMonth } from '@shared/dates'
import { percentChange } from '@/ui'
import { useData, useToday, type DataState } from '@/lib'

/** Every piece of data on the page refreshes on these scopes ('all' is always included by useData). */
export const SCOPES: readonly ChangeScope[] = ['finance', 'sites', 'settings']

export const PERIODS = [
  { value: '1', months: 1, label: 'Este mês' },
  { value: '3', months: 3, label: '3 meses' },
  { value: '6', months: 6, label: '6 meses' },
  { value: '12', months: 12, label: '12 meses' },
] as const
export type PeriodValue = (typeof PERIODS)[number]['value']
export const DEFAULT_PERIOD: PeriodValue = '1'

/** The chart always shows at least this many months, even for the shorter periods. */
const MIN_CHART_MONTHS = 6

export interface Totals {
  lucrosCents: number
  despesasCents: number
  fixasCents: number
  fixasPagasCents: number
  fixasPendentesCents: number
  saldoCents: number
}

/** Changes against the previous period, in percent. null = no basis for a comparison. */
/** gastos = despesas + despesas fixas. */
export type Changes = Record<'lucros' | 'despesas' | 'fixas' | 'gastos' | 'saldo', number | null>

export interface ChartPoint {
  month: YearMonth
  lucrosCents: number
  despesasCents: number
  fixasCents: number
  /** despesas + despesas fixas */
  gastosCents: number
}

export interface Overview {
  months: number
  current: Totals
  /** null when the previous period has no entries at all. */
  changes: Changes | null
  chart: ChartPoint[]
  /** The current calendar month, for the monthly goal. */
  thisMonth: Totals
}

export function sumSummaries(items: readonly MonthSummary[]): Totals {
  const total: Totals = { lucrosCents: 0, despesasCents: 0, fixasCents: 0, fixasPagasCents: 0, fixasPendentesCents: 0, saldoCents: 0 }
  for (const item of items) {
    total.lucrosCents += item.lucrosCents
    total.despesasCents += item.despesasCents
    total.fixasCents += item.fixasCents
    total.fixasPagasCents += item.fixasPagasCents
    total.fixasPendentesCents += item.fixasPendentesCents
    total.saldoCents += item.saldoCents
  }
  return total
}

function hasActivity(totals: Totals): boolean {
  return totals.lucrosCents !== 0 || totals.despesasCents !== 0 || totals.fixasCents !== 0
}

export function computeChanges(current: Totals, previous: Totals): Changes | null {
  if (!hasActivity(previous)) return null
  return {
    lucros: percentChange(current.lucrosCents, previous.lucrosCents),
    despesas: percentChange(current.despesasCents, previous.despesasCents),
    fixas: percentChange(current.fixasCents, previous.fixasCents),
    gastos: percentChange(current.despesasCents + current.fixasCents, previous.despesasCents + previous.fixasCents),
    saldo: percentChange(current.saldoCents, previous.saldoCents),
  }
}

export function toChartPoint(item: MonthSummary): ChartPoint {
  return {
    month: item.month,
    lucrosCents: item.lucrosCents,
    despesasCents: item.despesasCents,
    fixasCents: item.fixasCents,
    gastosCents: item.despesasCents + item.fixasCents,
  }
}

/** Builds everything the figures and the chart need from two summary calls. Pure, so it is easy to reason about. */
export function buildOverview(months: number, now: YearMonth, series: readonly MonthSummary[], previous: readonly MonthSummary[]): Overview {
  const periodFrom = addMonths(now, -(months - 1))
  const current = sumSummaries(series.filter((s) => s.month >= periodFrom && s.month <= now))
  const thisMonth = sumSummaries(series.filter((s) => s.month === now))
  return {
    months,
    current,
    changes: computeChanges(current, sumSummaries(previous)),
    chart: [...series].sort((a, b) => a.month.localeCompare(b.month)).map(toChartPoint),
    thisMonth,
  }
}

/** Loads the current period (plus enough months for the chart) and the previous period of the same length. */
export function useOverview(months: number): DataState<Overview> {
  const today = useToday() // a new day (or month) loads the figures again
  return useData(async () => {
    const now = currentMonth()
    const chartFrom = addMonths(now, -(Math.max(months, MIN_CHART_MONTHS) - 1))
    const previousTo = addMonths(now, -months)
    const previousFrom = addMonths(previousTo, -(months - 1))
    const [series, previous] = await Promise.all([
      window.api.finance.summary(chartFrom, now),
      window.api.finance.summary(previousFrom, previousTo),
    ])
    return buildOverview(months, now, series, previous)
  }, [months, today], SCOPES)
}

export function compareLabel(months: number): string {
  return months === 1 ? 'vs. mês anterior' : `vs. ${months} meses anteriores`
}

export function periodLabel(months: number): string {
  return months === 1 ? 'neste mês' : `nos últimos ${months} meses`
}
