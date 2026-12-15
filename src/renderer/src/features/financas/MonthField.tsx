import type { ReactNode } from 'react'
import type { YearMonth } from '@shared/contract'
import { MonthPicker } from '@/ui'

interface MonthFieldProps {
  label: string
  value: YearMonth
  onChange: (month: YearMonth) => void
  hint?: ReactNode
  error?: string
}

/** A labelled month chooser for forms. Field does not wrap MonthPicker (it is a button group), so the label is plain text and the picker names itself. */
export function MonthField({ label, value, onChange, hint, error }: MonthFieldProps) {
  return (
    <div className="gd-field">
      <span className="gd-label">{label}</span>
      <div><MonthPicker label={label} value={value} onChange={onChange} /></div>
      {hint ? <p className="gd-hint">{hint}</p> : null}
      {error ? <p className="gd-error" role="alert">{error}</p> : null}
    </div>
  )
}
