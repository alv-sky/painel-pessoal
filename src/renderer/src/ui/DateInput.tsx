import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Calendar } from 'lucide-react'
import type { ISODate } from '@shared/contract'
import { formatDateBR, isISODate, parseDateBR } from '@shared/dates'
import { IconButton } from './IconButton'
import { TextInput, type TextInputProps } from './TextInput'

export interface DateInputProps extends Omit<TextInputProps, 'value' | 'defaultValue' | 'onChange' | 'type' | 'prefix' | 'suffix' | 'inputMode' | 'min' | 'max'> {
  /** ISO date (YYYY-MM-DD), or null when empty or incomplete. */
  value: ISODate | null
  onChange: (date: ISODate | null) => void
  /** Limits of the native calendar (ISO dates). Typed dates are not limited: validate them in the form. */
  min?: ISODate
  max?: ISODate
}

/** Adds the slashes while the user types digits: 01122026 becomes 01/12/2026. */
function mask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8)
  if (digits.length > 4) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return digits
}

/**
 * Date typed as DD/MM/AAAA (slashes are added for you) with a calendar button for the native picker.
 * Reports an ISO date, or null while the text is empty or not a real date (non-empty invalid text is shown in red).
 * To clear it from outside after the user typed something invalid, change its React `key`.
 */
export function DateInput({ value, onChange, min, max, invalid, placeholder = 'DD/MM/AAAA', ...rest }: DateInputProps) {
  const [text, setText] = useState(() => (value ? formatDateBR(value) : ''))
  const lastReported = useRef<ISODate | null>(value)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (value === lastReported.current) return
    lastReported.current = value
    setText(value ? formatDateBR(value) : '')
  }, [value])

  const report = (next: string) => {
    const date = next.length === 10 ? parseDateBR(next) : null
    lastReported.current = date
    setText(next)
    onChange(date)
  }
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value.trim()
    // A whole date pasted as 1/12/2026 or 2026-12-01: read it as a date before the digit mask scrambles it.
    const pasted = /^\d{4}-\d{2}-\d{2}$/.test(raw) && isISODate(raw) ? raw : /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(raw) ? parseDateBR(raw) : null
    report(pasted ? formatDateBR(pasted) : mask(event.target.value))
  }
  const openPicker = () => {
    const element = picker.current
    if (!element) return
    if (typeof element.showPicker === 'function') element.showPicker()
    else element.click()
  }

  const bad = text !== '' && (text.length !== 10 || parseDateBR(text) === null)
  return (
    <TextInput
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={placeholder}
      maxLength={10}
      value={text}
      onChange={handleChange}
      invalid={invalid || bad || undefined}
      suffix={(
        <>
          <IconButton label="Abrir calendário" icon={<Calendar aria-hidden="true" />} size="sm" variant="ghost" disabled={rest.disabled} onClick={openPicker} />
          <input
            ref={picker}
            type="date"
            className="gd-date-native"
            tabIndex={-1}
            aria-hidden="true"
            min={min}
            max={max}
            value={value ?? ''}
            onChange={(event) => { if (event.target.value) report(formatDateBR(event.target.value)) }}
          />
        </>
      )}
    />
  )
}
