import type { ComponentProps } from 'react'
import { ChevronDown } from 'lucide-react'
import { cx } from './cx'
import { useFieldControl } from './Field'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps extends Omit<ComponentProps<'select'>, 'value' | 'onChange' | 'children'> {
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<SelectOption>
  /** Shown (and not selectable) while value is "". For "no category" add an option with value "" instead. */
  placeholder?: string
  invalid?: boolean
}

/** Styled native select: keyboard and screen readers work as usual. Values are strings; convert ids yourself. */
export function Select({ value, onChange, options, placeholder, invalid, className, disabled, id, 'aria-describedby': describedBy, ...rest }: SelectProps) {
  const control = useFieldControl({ id, invalid, 'aria-describedby': describedBy })
  return (
    <div className={cx('gd-input gd-select', className)} data-invalid={control.invalid || undefined} data-disabled={disabled || undefined}>
      <select
        id={control.id}
        value={value}
        disabled={disabled}
        aria-invalid={control.invalid || undefined}
        aria-describedby={control.describedBy}
        required={control.required || undefined}
        onChange={(event) => onChange(event.target.value)}
        {...rest}
      >
        {placeholder ? <option value="" disabled>{placeholder}</option> : null}
        {options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </select>
      <ChevronDown aria-hidden="true" />
    </div>
  )
}
