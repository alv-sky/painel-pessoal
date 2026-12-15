// Despesas parceladas: shared by main (creates the entries) and the form (shows the preview).
import type { ISODate } from './contract'
import { addMonths, dueDateFor, monthOf } from './dates'

/** Amounts of each installment: the total split evenly, the leftover cents on the first one. */
export function splitInstallments(totalCents: number, count: number): number[] {
  const base = Math.floor(totalCents / count)
  return Array.from({ length: count }, (_, i) => (i === 0 ? totalCents - base * (count - 1) : base))
}

/** Date of installment i (0-based): same day as the first, i months later, clamped to that month's last day. */
export function installmentDate(first: ISODate, i: number): ISODate {
  return dueDateFor(addMonths(monthOf(first), i), Number(first.slice(8, 10)))
}
