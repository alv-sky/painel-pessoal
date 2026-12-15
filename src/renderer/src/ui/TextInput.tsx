import type { ComponentProps, ReactNode } from 'react'
import { cx } from './cx'
import { useFieldControl } from './Field'

export interface TextInputProps extends Omit<ComponentProps<'input'>, 'prefix'> {
  /** Red error state. Inside a <Field error="..."> it is set for you. */
  invalid?: boolean
  /** Text or icon before the value (for example "R$"). */
  prefix?: ReactNode
  suffix?: ReactNode
}

export function TextInput({ invalid, prefix, suffix, className, disabled, id, 'aria-describedby': describedBy, ...rest }: TextInputProps) {
  const control = useFieldControl({ id, invalid, 'aria-describedby': describedBy })
  return (
    <div className={cx('gd-input', className)} data-invalid={control.invalid || undefined} data-disabled={disabled || undefined}>
      {prefix ? <span className="gd-input-affix">{prefix}</span> : null}
      <input id={control.id} aria-invalid={control.invalid || undefined} aria-describedby={control.describedBy} required={control.required || undefined} disabled={disabled} {...rest} />
      {suffix ? <span className="gd-input-affix">{suffix}</span> : null}
    </div>
  )
}

export interface TextAreaProps extends ComponentProps<'textarea'> {
  invalid?: boolean
}

export function TextArea({ invalid, className, disabled, id, 'aria-describedby': describedBy, rows = 4, ...rest }: TextAreaProps) {
  const control = useFieldControl({ id, invalid, 'aria-describedby': describedBy })
  return (
    <div className={cx('gd-input', className)} data-multiline="true" data-invalid={control.invalid || undefined} data-disabled={disabled || undefined}>
      <textarea id={control.id} rows={rows} aria-invalid={control.invalid || undefined} aria-describedby={control.describedBy} required={control.required || undefined} disabled={disabled} {...rest} />
    </div>
  )
}
