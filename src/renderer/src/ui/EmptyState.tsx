import type { ReactNode } from 'react'

export interface EmptyStateProps {
  /** A lucide icon element. */
  icon?: ReactNode
  title: string
  text?: ReactNode
  /** Usually a <Button>. */
  action?: ReactNode
}

/** What to show instead of an empty list or a failed load. Say what is missing and what to do next. */
export function EmptyState({ icon, title, text, action }: EmptyStateProps) {
  return (
    <div className="gd-empty-state">
      {icon ? <div className="gd-empty-icon" aria-hidden="true">{icon}</div> : null}
      <h2>{title}</h2>
      {text ? <p>{text}</p> : null}
      {action ? <div className="gd-empty-action">{action}</div> : null}
    </div>
  )
}
