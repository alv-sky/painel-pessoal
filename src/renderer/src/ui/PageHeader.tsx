import type { ReactNode } from 'react'

export interface PageHeaderProps {
  title: string
  /** Muted line under the title. */
  subtitle?: ReactNode
  /** Right slot: period selector, buttons. */
  actions?: ReactNode
}

/** Big bold page title with a muted line under it and a slot on the right. One per page, at the top. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="gd-view-head" data-gd-enter>
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="gd-view-actions">{actions}</div> : null}
    </header>
  )
}
