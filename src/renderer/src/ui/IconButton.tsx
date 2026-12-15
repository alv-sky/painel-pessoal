import type { ComponentProps, ReactNode } from 'react'
import { cx } from './cx'
import type { Placement } from './floating'
import { Tooltip } from './Tooltip'

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children' | 'aria-label'> {
  /** Required: it is the accessible name and the tooltip text. */
  label: string
  /** A lucide icon element, for example <Plus />. */
  icon: ReactNode
  size?: 'sm' | 'md'
  variant?: 'glass' | 'ghost' | 'solid'
  /** Toggle buttons: sets aria-pressed and the raised look. */
  pressed?: boolean
  /** Navigation buttons: sets aria-current="page" and the raised look. */
  current?: boolean
  tooltip?: Placement | false
}

export function IconButton({ label, icon, size = 'md', variant = 'glass', pressed, current, tooltip = 'top', type = 'button', className, ...rest }: IconButtonProps) {
  const button = (
    <button
      type={type}
      className={cx('gd-icon-btn', className)}
      data-size={size}
      data-variant={variant}
      aria-label={label}
      aria-pressed={pressed}
      aria-current={current ? 'page' : undefined}
      {...rest}
    >
      {icon}
    </button>
  )
  return tooltip === false ? button : <Tooltip label={label} placement={tooltip}>{button}</Tooltip>
}
