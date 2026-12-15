import type { ComponentProps, ReactNode } from 'react'
import { cx } from './cx'

export interface GlassCardProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** plain: the default card. raised: lighter, floats higher. accent: the solid teal card (use one per page). */
  variant?: 'plain' | 'raised' | 'accent'
  padding?: 'none' | 'sm' | 'md' | 'lg'
  as?: 'div' | 'section' | 'article'
  /** With title, subtitle or action the card starts with a header row. */
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  /** Fade-and-rise entrance when the page appears. Set false for cards that mount later (dialogs, lists). */
  enter?: boolean
}

export function GlassCard({
  variant = 'plain', padding = 'md', as: Tag = 'div', title, subtitle, action, enter = true, className, children, ...rest
}: GlassCardProps) {
  const hasHead = title !== undefined || subtitle !== undefined || action !== undefined
  return (
    <Tag className={cx('gd-card', className)} data-variant={variant} data-padding={padding} data-gd-enter={enter ? '' : undefined} {...rest}>
      {hasHead ? (
        <header className="gd-card-head">
          <div>
            {title !== undefined ? <h2>{title}</h2> : null}
            {subtitle !== undefined ? <p>{subtitle}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      {children}
    </Tag>
  )
}
