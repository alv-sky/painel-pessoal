import { describe, expect, it } from 'vitest'
import { formatBRL, formatCents, formatCentsCsv, isValidCents, MAX_CENTS, parseBRL } from '@shared/money'

describe('parseBRL', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['R$ 1.234,56', 123456],
    ['r$1.234,56', 123456],
    ['R$ 1.234,56', 123456],
    ['R$ 1.234,56', 123456],
    ['  15  ', 1500],
    ['12,5', 1250],
    ['0,01', 1],
    ['00,50', 50],
    ['1234', 123400],
    ['1.234', 123400],
    ['1.234.567', 123456700],
    ['1.234,5', 123450],
    ['1234.56', 123456],
    ['12.5', 1250],
    ['1 234,56', 123456],
    ['999.999.999,99', MAX_CENTS],
  ])('%j -> %d cents', (input, cents) => {
    expect(parseBRL(input)).toBe(cents)
  })

  it.each(['', '   ', 'R$', '0', '0,00', '-5', '-1.234,56', 'abc', '1,234.56', '1.23,45', '12,345', '1.2345', '1..234', ',50', '1.000.000.000,00', '1e5', 'NaN'])(
    'rejects %j',
    (input) => {
      expect(parseBRL(input)).toBeNull()
    },
  )

  it('never returns a float', () => {
    for (const s of ['0,10', '0,29', '1,15', '19,99', '1.000,07']) expect(Number.isInteger(parseBRL(s))).toBe(true)
    expect(parseBRL('0,29')).toBe(29)
    expect(parseBRL('19,99')).toBe(1999)
  })
})

describe('formatting', () => {
  it('formats pt-BR amounts', () => {
    expect(formatBRL(123456)).toBe('R$ 1.234,56')
    expect(formatBRL(5)).toBe('R$ 0,05')
    expect(formatBRL(100)).toBe('R$ 1,00')
    expect(formatBRL(-150)).toBe('-R$ 1,50')
    expect(formatCents(100000000)).toBe('1.000.000,00')
    expect(formatCents(0)).toBe('0,00')
  })

  it('formats CSV amounts without thousands separator', () => {
    expect(formatCentsCsv(123456)).toBe('1234,56')
    expect(formatCentsCsv(100000000)).toBe('1000000,00')
    expect(formatCentsCsv(7)).toBe('0,07')
  })
})

describe('isValidCents', () => {
  it('accepts only positive safe integers up to the maximum', () => {
    expect(isValidCents(1)).toBe(true)
    expect(isValidCents(MAX_CENTS)).toBe(true)
    expect(isValidCents(MAX_CENTS + 1)).toBe(false)
    expect(isValidCents(0)).toBe(false)
    expect(isValidCents(-1)).toBe(false)
    expect(isValidCents(1.5)).toBe(false)
    expect(isValidCents(Number.NaN)).toBe(false)
    expect(isValidCents('100')).toBe(false)
    expect(isValidCents(null)).toBe(false)
  })
})
