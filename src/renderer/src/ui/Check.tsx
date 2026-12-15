import type { ComponentProps, ReactNode } from 'react'
import { cx } from './cx'

export interface CheckProps extends Omit<ComponentProps<'input'>, 'type' | 'checked' | 'onChange' | 'role'> {
  checked: boolean
  onChange: (checked: boolean) => void
  label: ReactNode
  /** Muted line under the label. */
  description?: ReactNode
}

function CheckControl({ checked, onChange, label, description, className, disabled, switchRole, ...rest }: CheckProps & { switchRole: boolean }) {
  return (
    <label className={cx('gd-check', className)} data-disabled={disabled || undefined}>
      <input type="checkbox" role={switchRole ? 'switch' : undefined} checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} {...rest} />
      <span className="gd-check-text">
        {label}
        {description ? <small>{description}</small> : null}
      </span>
    </label>
  )
}

/** Square checkbox with its label. */
export function Checkbox(props: CheckProps) {
  return <CheckControl {...props} switchRole={false} />
}

/** On/off switch (role="switch") with its label. For settings that apply immediately. */
export function Toggle(props: CheckProps) {
  return <CheckControl {...props} switchRole />
}
