import { useEffect, useRef, useState, type ChangeEvent, type FocusEvent } from 'react'
import { formatCents, parseBRL } from '@shared/money'
import { TextInput, type TextInputProps } from './TextInput'

export interface MoneyInputProps extends Omit<TextInputProps, 'value' | 'defaultValue' | 'onChange' | 'type' | 'prefix' | 'inputMode'> {
  /** Integer cents, or null when empty or not valid. */
  value: number | null
  onChange: (cents: number | null) => void
  /** Accepts 0 (typed as 0, 0,00…) as a valid value, for amounts that may be empty, such as a saving after a full withdrawal. */
  allowZero?: boolean
}

const ZERO = /^\s*0*(?:[.,]0*)?\s*$/

/**
 * Text field with an "R$" prefix. The user may type 1.234,56 or 1234,56. It reports integer cents, or null when the
 * text is empty, zero, negative or not a number; non-empty invalid text also gets the red error state.
 * To clear it from outside after the user typed something invalid, change its React `key`.
 */
export function MoneyInput({ value, onChange, onBlur, invalid, allowZero = false, placeholder = '0,00', ...rest }: MoneyInputProps) {
  const parse = (s: string): number | null => (allowZero && /\d/.test(s) && ZERO.test(s) ? 0 : parseBRL(s))
  const [text, setText] = useState(() => (value === null ? '' : formatCents(value)))
  const lastReported = useRef<number | null>(value)

  // The value changed from outside (a record was loaded): show it. Our own changes are skipped.
  useEffect(() => {
    if (value === lastReported.current) return
    lastReported.current = value
    setText(value === null ? '' : formatCents(value))
  }, [value])

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value
    const cents = next.trim() === '' ? null : parse(next)
    lastReported.current = cents
    setText(next)
    onChange(cents)
  }
  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    const cents = parse(text)
    if (cents !== null) setText(formatCents(cents))
    onBlur?.(event)
  }

  const bad = text.trim() !== '' && parse(text) === null
  return (
    <TextInput
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      prefix="R$"
      placeholder={placeholder}
      value={text}
      onChange={handleChange}
      onBlur={handleBlur}
      invalid={invalid || bad || undefined}
    />
  )
}
