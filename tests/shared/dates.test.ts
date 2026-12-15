import { describe, expect, it } from 'vitest'
import {
  addDays, addMonths, currentMonth, daysBetween, daysInMonth, dueDateFor, formatDateBR, formatMonthBR, formatMonthShortBR,
  isISODate, isYearMonth, monthsBetween, parseDateBR, todayISO,
} from '@shared/dates'

describe('month arithmetic', () => {
  it('adds and subtracts months across years', () => {
    expect(addMonths('2026-11', 3)).toBe('2027-02')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-03', -15)).toBe('2024-12')
    expect(addMonths('2026-05', 0)).toBe('2026-05')
    expect(addMonths('2026-05', 24)).toBe('2028-05')
  })

  it('lists months inclusively', () => {
    expect(monthsBetween('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
    expect(monthsBetween('2026-05', '2026-05')).toEqual(['2026-05'])
    expect(monthsBetween('2026-06', '2026-05')).toEqual([])
  })

  it('knows month lengths, leap years included', () => {
    expect(daysInMonth('2026-02')).toBe(28)
    expect(daysInMonth('2028-02')).toBe(29)
    expect(daysInMonth('2100-02')).toBe(28)
    expect(daysInMonth('2000-02')).toBe(29)
    expect(daysInMonth('2026-04')).toBe(30)
    expect(daysInMonth('2026-12')).toBe(31)
  })
})

describe('dueDateFor', () => {
  it('clamps a due day past the end of the month to its last day', () => {
    expect(dueDateFor('2026-02', 31)).toBe('2026-02-28')
    expect(dueDateFor('2026-02', 29)).toBe('2026-02-28')
    expect(dueDateFor('2028-02', 30)).toBe('2028-02-29')
    expect(dueDateFor('2026-04', 31)).toBe('2026-04-30')
    expect(dueDateFor('2026-01', 31)).toBe('2026-01-31')
  })

  it('keeps normal days and pads them', () => {
    expect(dueDateFor('2026-02', 5)).toBe('2026-02-05')
    expect(dueDateFor('2026-12', 10)).toBe('2026-12-10')
  })
})

describe('validation and parsing', () => {
  it('validates ISO dates and months', () => {
    expect(isISODate('2026-12-01')).toBe(true)
    expect(isISODate('2028-02-29')).toBe(true)
    expect(isISODate('2026-02-29')).toBe(false)
    expect(isISODate('2026-13-01')).toBe(false)
    expect(isISODate('2026-1-01')).toBe(false)
    expect(isISODate('01/12/2026')).toBe(false)
    expect(isISODate(20261201)).toBe(false)
    expect(isYearMonth('2026-12')).toBe(true)
    expect(isYearMonth('2026-00')).toBe(false)
    expect(isYearMonth('2026-13')).toBe(false)
    expect(isYearMonth('2026-12-01')).toBe(false)
  })

  it('parses pt-BR dates', () => {
    expect(parseDateBR('01/12/2026')).toBe('2026-12-01')
    expect(parseDateBR('1/2/2026')).toBe('2026-02-01')
    expect(parseDateBR('01122026')).toBe('2026-12-01')
    expect(parseDateBR('31/02/2026')).toBeNull()
    expect(parseDateBR('2026-12-01')).toBeNull()
  })

  it('formats pt-BR dates and months', () => {
    expect(formatDateBR('2026-12-01')).toBe('01/12/2026')
    expect(formatMonthBR('2026-03')).toBe('março de 2026')
    expect(formatMonthShortBR('2026-12')).toBe('dez/26')
  })
})

describe('days', () => {
  it('adds days and counts the difference', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30)
    expect(daysBetween('2026-12-31', '2026-12-01')).toBe(-30)
  })

  it('uses the local calendar for today', () => {
    const d = new Date(2026, 11, 1, 23, 59)
    expect(todayISO(d)).toBe('2026-12-01')
    expect(currentMonth(d)).toBe('2026-12')
  })
})
