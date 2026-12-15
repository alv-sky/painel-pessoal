import type { FixedAmount, YearMonth } from '@shared/contract'

/**
 * Amount of a fixed expense in month M: the change with the greatest fromMonth <= M,
 * or the earliest one when M is before all of them. `amounts` must be sorted ascending and not empty.
 */
export function effectiveAmount(amounts: readonly FixedAmount[], month: YearMonth): number {
  let result = amounts[0]!.amountCents
  for (const a of amounts) {
    if (a.fromMonth <= month) result = a.amountCents
    else break
  }
  return result
}

/** Active when startMonth <= M and (no end, or M <= endMonth). */
export function isActiveIn(fx: { startMonth: YearMonth; endMonth: YearMonth | null }, month: YearMonth): boolean {
  return fx.startMonth <= month && (fx.endMonth === null || month <= fx.endMonth)
}
