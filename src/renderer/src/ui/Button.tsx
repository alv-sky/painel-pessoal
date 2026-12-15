import type { ComponentProps, ReactNode } from 'react'
import { cx } from './cx'
import { Spinner } from './Spinner'

export interface ButtonProps extends ComponentProps<'button'> {
  /** primary: dark solid pill. secondary: light glass pill. ghost: text only. danger: destructive. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  /** Shows a spinner, disables the button and keeps its width. */
  loading?: boolean
  /** Icon before the label (a lucide icon element). */
  icon?: ReactNode
}

export function Button({ variant = 'secondary', size = 'md', loading = false, icon, type = 'button', className, disabled, children, ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('gd-btn', className)}
      data-variant={variant}
      data-size={size}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {icon}
      {children !== undefined && children !== null ? <span>{children}</span> : null}
      {loading ? <Spinner /> : null}
    </button>
  )
}
