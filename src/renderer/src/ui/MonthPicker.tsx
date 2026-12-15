import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { YearMonth } from '@shared/contract'
import { addMonths, formatMonthBR } from '@shared/dates'
import { IconButton } from './IconButton'

export interface MonthPickerProps {
  value: YearMonth
  onChange: (month: YearMonth) => void
  /** Earliest and latest month that can be chosen. */
  min?: YearMonth
  max?: YearMonth
  /** Accessible name of the group. */
  label?: string
}

/** Previous and next arrows around the month name ("Dezembro de 2026"). */
export function MonthPicker({ value, onChange, min, max, label = 'Mês' }: MonthPickerProps) {
  const name = formatMonthBR(value)
  return (
    <div className="gd-month" role="group" aria-label={label}>
      <IconButton label="Mês anterior" icon={<ChevronLeft aria-hidden="true" />} size="sm" disabled={min !== undefined && value <= min} onClick={() => onChange(addMonths(value, -1))} />
      <span className="gd-month-label" aria-live="polite">{name.charAt(0).toUpperCase() + name.slice(1)}</span>
      <IconButton label="Próximo mês" icon={<ChevronRight aria-hidden="true" />} size="sm" disabled={max !== undefined && value >= max} onClick={() => onChange(addMonths(value, 1))} />
    </div>
  )
}
