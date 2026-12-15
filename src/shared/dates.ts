/** Calendar helpers. ISODate = "YYYY-MM-DD", YearMonth = "YYYY-MM". All "today" values use the computer's time zone. */
import type { ISODate, YearMonth } from './contract'

const pad = (n: number, len = 2) => String(n).padStart(len, '0')

export function isISODate(v: unknown): v is ISODate {
  if (typeof v !== 'string') return false
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return false
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3])
  return y >= 1900 && y <= 9999 && mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(`${m[1]}-${m[2]}`)
}

export function isYearMonth(v: unknown): v is YearMonth {
  if (typeof v !== 'string') return false
  const m = /^(\d{4})-(\d{2})$/.exec(v)
  return !!m && Number(m[1]) >= 1900 && Number(m[2]) >= 1 && Number(m[2]) <= 12
}

export function toISODate(d: Date): ISODate {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now)
}

export function currentMonth(now: Date = new Date()): YearMonth {
  return todayISO(now).slice(0, 7)
}

export function monthOf(date: ISODate): YearMonth {
  return date.slice(0, 7)
}

export function daysInMonth(ym: YearMonth): number {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  return new Date(y, m, 0).getDate()
}

export function firstDay(ym: YearMonth): ISODate {
  return `${ym}-01`
}

export function lastDay(ym: YearMonth): ISODate {
  return `${ym}-${pad(daysInMonth(ym))}`
}

/** addMonths("2026-11", 3) -> "2027-02". Negative n goes back. */
export function addMonths(ym: YearMonth, n: number): YearMonth {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  const total = y * 12 + (m - 1) + n
  return `${pad(Math.floor(total / 12), 4)}-${pad((total % 12 + 12) % 12 + 1)}`
}

/** Every month from `from` to `to`, inclusive. Empty when from > to. */
export function monthsBetween(from: YearMonth, to: YearMonth): YearMonth[] {
  const out: YearMonth[] = []
  for (let m = from; m <= to && out.length < 1200; m = addMonths(m, 1)) out.push(m)
  return out
}

/** Due date of a fixed expense in a month. A due day past the month's end becomes its last day. */
export function dueDateFor(ym: YearMonth, dueDay: number): ISODate {
  return `${ym}-${pad(Math.min(Math.max(1, Math.trunc(dueDay)), daysInMonth(ym)))}`
}

export function addDays(date: ISODate, n: number): ISODate {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return toISODate(new Date(y, m - 1, d + n))
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  const [ay, am, ad] = a.split('-').map(Number) as [number, number, number]
  const [by, bm, bd] = b.split('-').map(Number) as [number, number, number]
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000)
}

/** "2026-12-01" -> "01/12/2026". */
export function formatDateBR(date: ISODate): string {
  const [y, m, d] = date.split('-')
  return `${d}/${m}/${y}`
}

/** ISO date-time -> "01/12/2026" in the computer's time zone. */
export function formatDateTimeBR(iso: string, withTime = false): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const date = formatDateBR(toISODate(d))
  return withTime ? `${date} ${pad(d.getHours())}:${pad(d.getMinutes())}` : date
}

/** "01/12/2026" (also "1/12/2026" and "01122026") -> "2026-12-01", or null when it is not a real date. */
export function parseDateBR(input: string): ISODate | null {
  const s = input.trim()
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(s)
  if (!m) return null
  const iso = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`
  return isISODate(iso) ? iso : null
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** "2026-12" -> "dezembro de 2026". */
export function formatMonthBR(ym: YearMonth): string {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  return `${MONTHS[m - 1]} de ${y}`
}

/** "2026-12" -> "dez/26" (chart labels). */
export function formatMonthShortBR(ym: YearMonth): string {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  return `${MONTHS_SHORT[m - 1]}/${String(y).slice(2)}`
}
