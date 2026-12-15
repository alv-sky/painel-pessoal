/** Money helpers. Amounts are integer cents everywhere; these functions never use floating point for the value. */

/** Largest amount accepted: R$ 999.999.999,99. */
export const MAX_CENTS = 99_999_999_999

const NBSP = /[  ]/g

function group(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** 123456 -> "1.234,56". Negative values get a leading minus. */
export function formatCents(cents: number): string {
  const n = Math.trunc(Math.abs(cents))
  const s = String(n).padStart(3, '0')
  const body = `${group(s.slice(0, -2))},${s.slice(-2)}`
  return cents < 0 ? `-${body}` : body
}

/** 123456 -> "R$ 1.234,56" (regular space, so it is safe in CSV and tests). */
export function formatBRL(cents: number): string {
  const body = formatCents(Math.abs(cents))
  return cents < 0 ? `-R$ ${body}` : `R$ ${body}`
}

/** 123456 -> "1234,56", for CSV cells that Brazilian Excel reads as numbers. */
export function formatCentsCsv(cents: number): string {
  return formatCents(cents).replace(/\./g, '')
}

/**
 * Parses what a person types as an amount in pt-BR and returns integer cents, or null when it is not a valid amount.
 * Accepts "1.234,56", "1234,56", "1234", "R$ 1.234,56", "12,5" and also a dot as decimal separator ("1234.56").
 * "1.234" is one thousand two hundred and thirty-four (pt-BR thousands), not 1,234.
 * Zero, negative and malformed values return null.
 */
export function parseBRL(input: string): number | null {
  if (typeof input !== 'string') return null
  let s = input.replace(NBSP, ' ').trim()
  s = s.replace(/^R\$\s*/i, '').replace(/\s+/g, '')
  if (s === '') return null

  let intPart: string
  let decPart = ''
  if (s.includes(',')) {
    const m = /^(\d{1,3}(?:\.\d{3})+|\d+),(\d{1,2})$/.exec(s)
    if (!m) return null
    intPart = m[1]!.replace(/\./g, '')
    decPart = m[2]!
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) {
    intPart = s.replace(/\./g, '')
  } else if (/^\d+\.\d{1,2}$/.test(s)) {
    const [i, d] = s.split('.')
    intPart = i!
    decPart = d!
  } else if (/^\d+$/.test(s)) {
    intPart = s
  } else {
    return null
  }

  intPart = intPart.replace(/^0+(?=\d)/, '')
  if (intPart.length > 9) return null
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_CENTS) return null
  return cents
}

/** True for a value that may be stored as an amount. */
export function isValidCents(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= MAX_CENTS
}
